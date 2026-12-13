mod denoise;
mod audio_io;
mod dsp;
#[allow(dead_code)]
mod pro_dsp;
mod foreground;
mod soundpad;

use audio_io::{
    enumerate_devices, start_duplex_engine, start_monitor, ActiveStreams, DeviceListResponse, MonitorStream,
};
use dsp::{DspConfig, TelemetryData};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    LogicalSize, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DspPreset {
    pub id: String,
    pub name: String,
    pub tag: String,
    pub description: String,
    pub config: DspConfig,
}

struct AppState {
    config: Arc<Mutex<DspConfig>>,
    config_ver: Arc<AtomicU64>,
    muted: Arc<AtomicBool>,
    telemetry: Arc<Mutex<TelemetryData>>,
    streams: Mutex<Option<ActiveStreams>>,
    overlay: Mutex<(String, String, bool)>, // (stil, köşe, cpu göstergesi)
    overlay_visible: AtomicBool,
    usage: Arc<Mutex<(f32, f32)>>, // (cpu %, bellek MB) tüm uygulama süreçleri
    usage_active: Arc<AtomicBool>,
    pad: soundpad::Hub,
    monitor_stream: Mutex<Option<MonitorStream>>,
}

fn sync_usage_active(state: &AppState) {
    let vis = state.overlay_visible.load(Ordering::Relaxed);
    let cpu = state.overlay.lock().map(|o| o.2).unwrap_or(false);
    state.usage_active.store(vis && cpu, Ordering::Relaxed);
}

const CPU_PILL_W: f64 = 66.0;
const PILL_GAP: f64 = 6.0;

fn overlay_size(style: &str, cpu: bool) -> (f64, f64) {
    let (w, h) = match style {
        "dot" => (22.0, 22.0),
        "meter" => (92.0, 22.0),
        "full" => (150.0, 26.0),
        _ => (104.0, 24.0), // "pill"
    };
    (if cpu { w + PILL_GAP + CPU_PILL_W } else { w }, h)
}

fn place_overlay(w: &tauri::WebviewWindow, style: &str, corner: &str, cpu: bool) {
    let (ow, oh) = overlay_size(style, cpu);
    let _ = w.set_size(LogicalSize::new(ow, oh));
    // Pencerenin bulunduğu monitör ve gerçek piksel boyutu kullanılır (DPI ölçeklemesinde kayma olmasın)
    let mon = w.current_monitor().ok().flatten().or_else(|| w.primary_monitor().ok().flatten());
    if let Some(m) = mon {
        let scale = m.scale_factor();
        let area = m.work_area(); // görev çubuğunu hariç tutar
        let margin = 10.0 * scale;
        let (wp, hp) = match w.outer_size() {
            Ok(s) if s.width > 0 && s.height > 0 => (s.width as f64, s.height as f64),
            _ => (ow * scale, oh * scale),
        };
        let left = area.position.x as f64;
        let top = area.position.y as f64;
        let right = left + area.size.width as f64;
        let bottom = top + area.size.height as f64;
        let x = if corner.ends_with('l') { left + margin } else { right - wp - margin };
        let y = if corner.starts_with('t') { top + margin } else { bottom - hp - margin };
        let _ = w.set_position(PhysicalPosition::new(x as i32, y as i32));
    }
}

/// Ana pencereyi bulunduğu ekrana sığacak şekilde boyutlandırır (küçük ekran ve yüksek DPI için)
fn fit_main_window(app: &tauri::App) {
    let Some(w) = app.get_webview_window("main") else { return };
    let Some(m) = w.current_monitor().ok().flatten().or_else(|| w.primary_monitor().ok().flatten()) else { return };
    let scale = m.scale_factor();
    let area = m.work_area();
    let avail_w = area.size.width as f64 / scale;
    let avail_h = area.size.height as f64 / scale;
    let width = (avail_w * 0.94).min(1100.0).max(820.0);
    let height = (avail_h * 0.94).min(700.0).max(540.0);
    let _ = w.set_size(LogicalSize::new(width, height));
    let _ = w.center();
}

const APP_NAME: &str = if cfg!(feature = "pro") { "Boveya Audio Pro" } else { "Boveya Audio" };

fn config_file_path() -> PathBuf {
    let mut dir = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push(if cfg!(feature = "pro") { "BoveyaAudioPro" } else { "BoveyaAudio" });
    let _ = fs::create_dir_all(&dir);
    dir.push("boveya_profiles.json");
    dir
}

/// Ön plandaki uygulamanın dosya adı (Windows dışında her zaman boş)
#[tauri::command]
fn get_foreground_app() -> Option<String> {
    foreground::foreground_exe()
}

#[tauri::command]
fn list_audio_devices() -> DeviceListResponse {
    enumerate_devices()
}

#[tauri::command]
fn start_dsp_engine(
    input_id: String,
    output_id: String,
    config: DspConfig,
    state: State<'_, AppState>,
) -> Result<(), String> {
    // Önce eski akışları kapat (aynı cihazı iki kez açmamak için).
    if let Ok(mut active) = state.streams.lock() {
        *active = None;
    }
    state.muted.store(config.mute, Ordering::Relaxed);
    if let Ok(mut cfg) = state.config.lock() {
        *cfg = config;
    }
    state.config_ver.fetch_add(1, Ordering::Release);
    let streams = start_duplex_engine(
        &input_id,
        &output_id,
        Arc::clone(&state.config),
        Arc::clone(&state.config_ver),
        Arc::clone(&state.telemetry),
        Arc::clone(&state.pad.out),
    )?;
    if let Ok(mut active) = state.streams.lock() {
        *active = Some(streams);
    }
    Ok(())
}

#[tauri::command]
fn stop_dsp_engine(state: State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut active) = state.streams.lock() {
        *active = None;
    }
    if let Ok(mut m) = state.pad.out.lock() {
        m.stop_all();
    }
    Ok(())
}

#[tauri::command]
fn update_dsp_config(config: DspConfig, state: State<'_, AppState>) -> Result<(), String> {
    state.muted.store(config.mute, Ordering::Relaxed);
    if let Ok(mut cfg) = state.config.lock() {
        *cfg = config;
    }
    state.config_ver.fetch_add(1, Ordering::Release);
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StatusData {
    running: bool,
    muted: bool,
    overlay_style: String,
    overlay_corner: String,
    overlay_cpu: bool,
    cpu_percent: f32,
    mem_mb: f32,
    #[serde(flatten)]
    telemetry: TelemetryData,
}

/// Overlay penceresi bunu sorgular: motor açık mı + anlık seviye.
#[tauri::command]
fn get_status(state: State<'_, AppState>) -> StatusData {
    let running = state.streams.lock().map(|s| s.is_some()).unwrap_or(false);
    let mut telemetry = state.telemetry.lock().map(|t| t.clone()).unwrap_or_default();
    if !running {
        telemetry = TelemetryData::default();
    }
    let muted = state.muted.load(Ordering::Relaxed);
    let (overlay_style, overlay_corner, overlay_cpu) = state
        .overlay
        .lock()
        .map(|o| (o.0.clone(), o.1.clone(), o.2))
        .unwrap_or_default();
    let (cpu_percent, mem_mb) = state.usage.lock().map(|u| *u).unwrap_or((0.0, 0.0));
    StatusData {
        running,
        muted,
        overlay_style,
        overlay_corner,
        overlay_cpu,
        cpu_percent,
        mem_mb,
        telemetry,
    }
}

#[tauri::command]
fn set_overlay_visible(app: tauri::AppHandle, state: State<'_, AppState>, visible: bool) -> Result<(), String> {
    state.overlay_visible.store(visible, Ordering::Relaxed);
    sync_usage_active(&state);
    if let Some(w) = app.get_webview_window("overlay") {
        if visible {
            w.show().map_err(|e| e.to_string())?;
        } else {
            w.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
fn set_overlay(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    style: String,
    corner: String,
    show_cpu: bool,
) -> Result<(), String> {
    if let Ok(mut o) = state.overlay.lock() {
        *o = (style.clone(), corner.clone(), show_cpu);
    }
    sync_usage_active(&state);
    if let Some(w) = app.get_webview_window("overlay") {
        place_overlay(&w, &style, &corner, show_cpu);
    }
    Ok(())
}

#[tauri::command]
async fn install_virtual_mic() -> Result<String, String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(|| {
            use std::os::windows::process::CommandExt;
            let script = r#"
$ErrorActionPreference='Stop'
$d = Join-Path $env:TEMP 'boveya-vcable'
if (Test-Path $d) { Remove-Item $d -Recurse -Force }
New-Item -ItemType Directory $d | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -UseBasicParsing 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack46.zip' -OutFile (Join-Path $d 'p.zip')
Expand-Archive (Join-Path $d 'p.zip') -DestinationPath $d -Force
$setup = Get-ChildItem $d -Filter 'VBCABLE_Setup_x64.exe' -Recurse | Select-Object -First 1
if (-not $setup) { throw 'Kurulum dosyasi pakette bulunamadi.' }
Start-Process $setup.FullName -Verb RunAs -Wait
"#;
            let out = std::process::Command::new("powershell")
                .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script])
                .creation_flags(0x0800_0000)
                .output()
                .map_err(|e| format!("PowerShell başlatılamadı: {e}"))?;
            if out.status.success() {
                Ok("Kurulum penceresi kapandı.".to_string())
            } else {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                Err(if err.is_empty() { "Kurulum tamamlanamadı. Yönetici izni verilmemiş olabilir.".into() } else { err })
            }
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        Err("Sanal mikrofon kurulumu yalnızca Windows'ta çalışır.".to_string())
    }
}

/// Uygulamanın (ve WebView2 alt süreçlerinin) toplam CPU/bellek kullanımını yalnızca gerektiğinde ölçer.
fn spawn_usage_monitor(usage: Arc<Mutex<(f32, f32)>>, usage_active: Arc<AtomicBool>) {
    use std::collections::HashSet;
    use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};
    std::thread::spawn(move || {
        let me = Pid::from_u32(std::process::id());
        let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1) as f32;
        let mut sys: Option<System> = None;
        loop {
            if !usage_active.load(Ordering::Relaxed) {
                std::thread::sleep(std::time::Duration::from_millis(1500));
                continue;
            }
            let s = match sys.as_mut() {
                Some(s) => s,
                None => match System::new() {
                    Ok(new_sys) => {
                        sys = Some(new_sys);
                        sys.as_mut().unwrap()
                    }
                    Err(_) => return, // izleme kullanılamıyorsa gösterge 0 kalır, uygulama etkilenmez
                },
            };
            s.refresh_processes_specifics(
                ProcessesToUpdate::All,
                true,
                ProcessRefreshKind::nothing().with_cpu().with_memory(),
            );
            let mut family: HashSet<Pid> = HashSet::from([me]);
            loop {
                let before = family.len();
                for (pid, p) in s.processes() {
                    if let Some(parent) = p.parent() {
                        if family.contains(&parent) {
                            family.insert(*pid);
                        }
                    }
                }
                if family.len() == before {
                    break;
                }
            }
            let (mut cpu, mut mem) = (0.0_f32, 0.0_f32);
            for pid in &family {
                if let Some(p) = s.process(*pid) {
                    cpu += p.cpu_usage();
                    mem += p.memory() as f32;
                }
            }
            if let Ok(mut u) = usage.lock() {
                *u = ((cpu / cores).clamp(0.0, 100.0), mem / 1_048_576.0);
            }
            std::thread::sleep(std::time::Duration::from_millis(1500));
        }
    });
}

#[tauri::command]
fn get_telemetry(state: State<'_, AppState>) -> TelemetryData {
    state
        .telemetry
        .lock()
        .map(|t| t.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn save_profiles(profiles: Vec<DspPreset>) -> Result<(), String> {
    let path = config_file_path();
    let json = serde_json::to_string_pretty(&profiles).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    if fs::write(&tmp, &json).is_ok() && fs::rename(&tmp, &path).is_ok() {
        return Ok(());
    }
    let _ = fs::remove_file(&tmp);
    fs::write(path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_profiles() -> Vec<DspPreset> {
    let path = config_file_path();
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

// ---------------- Soundpad ----------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LoadedSound {
    duration_secs: f32,
}

/// Ses dosyasını çözüp belleğe alır (çalmadan önce bir kez yapılır)
#[tauri::command]
async fn soundpad_load(id: String, path: String, state: State<'_, AppState>) -> Result<LoadedSound, String> {
    let sound = tauri::async_runtime::spawn_blocking(move || soundpad::decode_file(&path))
        .await
        .map_err(|e| e.to_string())??;
    let duration_secs = sound.duration_secs();
    if let Ok(mut m) = state.pad.sounds.lock() {
        m.insert(id, Arc::new(sound));
    }
    Ok(LoadedSound { duration_secs })
}

#[tauri::command]
fn soundpad_forget(id: String, state: State<'_, AppState>) {
    if let Ok(mut m) = state.pad.sounds.lock() {
        m.remove(&id);
    }
    if let Ok(mut m) = state.pad.out.lock() {
        m.stop(&id);
    }
    if let Ok(mut m) = state.pad.monitor.lock() {
        m.stop(&id);
    }
}

#[tauri::command]
fn soundpad_play(id: String, volume: f32, looping: bool, state: State<'_, AppState>) -> Result<(), String> {
    let sound = state
        .pad
        .sounds
        .lock()
        .ok()
        .and_then(|m| m.get(&id).cloned())
        .ok_or_else(|| "Ses henüz yüklenmedi.".to_string())?;
    let gain = volume.clamp(0.0, 2.0);
    let running = state.streams.lock().map(|s| s.is_some()).unwrap_or(false);
    if running {
        if let Ok(mut m) = state.pad.out.lock() {
            m.play(&id, Arc::clone(&sound), gain, looping);
        }
    }
    let monitoring = state.monitor_stream.lock().map(|s| s.is_some()).unwrap_or(false);
    if monitoring {
        if let Ok(mut m) = state.pad.monitor.lock() {
            m.play(&id, sound, gain, looping);
        }
    }
    if !running && !monitoring {
        return Err("Ses duyulması için motoru başlatın veya kulaklık çıkışını açın.".into());
    }
    Ok(())
}

#[tauri::command]
fn soundpad_stop(id: String, state: State<'_, AppState>) {
    if let Ok(mut m) = state.pad.out.lock() {
        m.stop(&id);
    }
    if let Ok(mut m) = state.pad.monitor.lock() {
        m.stop(&id);
    }
}

#[tauri::command]
fn soundpad_stop_all(state: State<'_, AppState>) {
    if let Ok(mut m) = state.pad.out.lock() {
        m.stop_all();
    }
    if let Ok(mut m) = state.pad.monitor.lock() {
        m.stop_all();
    }
}

#[derive(Serialize)]
struct PlayingPad {
    id: String,
    progress: f32,
}

#[tauri::command]
fn soundpad_playing(state: State<'_, AppState>) -> Vec<PlayingPad> {
    let mut seen: Vec<PlayingPad> = Vec::new();
    for mixer in [&state.pad.out, &state.pad.monitor] {
        if let Ok(m) = mixer.lock() {
            for (id, progress) in m.playing() {
                if !seen.iter().any(|p| p.id == id) {
                    seen.push(PlayingPad { id, progress });
                }
            }
        }
    }
    seen
}

/// Soundpad ses seviyesi (0..2) ve kulaklık seviyesi aynıdır
#[tauri::command]
fn soundpad_set_master(volume: f32, state: State<'_, AppState>) {
    let v = volume.clamp(0.0, 2.0);
    if let Ok(mut m) = state.pad.out.lock() {
        m.master = v;
    }
    if let Ok(mut m) = state.pad.monitor.lock() {
        m.master = v;
    }
}

/// Kulaklık çıkışını açar (`output_id` verilirse) ya da kapatır (`None`)
#[tauri::command]
fn soundpad_set_monitor(output_id: Option<String>, state: State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut s) = state.monitor_stream.lock() {
        *s = None;
    }
    if let Ok(mut m) = state.pad.monitor.lock() {
        m.stop_all();
    }
    if let Some(id) = output_id {
        let stream = start_monitor(&id, Arc::clone(&state.pad.monitor))?;
        if let Ok(mut s) = state.monitor_stream.lock() {
            *s = Some(stream);
        }
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let def_cfg = DspConfig::default();
    let state = AppState {
        muted: Arc::new(AtomicBool::new(def_cfg.mute)),
        config: Arc::new(Mutex::new(def_cfg)),
        config_ver: Arc::new(AtomicU64::new(1)),
        telemetry: Arc::new(Mutex::new(TelemetryData::default())),
        streams: Mutex::new(None),
        overlay: Mutex::new(("pill".into(), "tr".into(), false)),
        overlay_visible: AtomicBool::new(true),
        usage: Arc::new(Mutex::new((0.0, 0.0))),
        usage_active: Arc::new(AtomicBool::new(false)),
        pad: soundpad::Hub::new(),
        monitor_stream: Mutex::new(None),
    };

    let mut builder = tauri::Builder::default();
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        // İkinci kez açılırsa yeni kopya başlatmak yerine mevcut pencereyi öne getir
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }));
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder
            .plugin(tauri_plugin_dialog::init())
            .plugin(tauri_plugin_global_shortcut::Builder::new().build());
    }
    builder
        .manage(state)
        .setup(|app| {
            let show_i = MenuItem::with_id(app, "show", &format!("{}'yu Göster", APP_NAME), true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Çıkış (Motoru Durdur)", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;
            let mut tray = TrayIconBuilder::with_id("main-tray")
                .tooltip(format!("{} arka planda çalışıyor", APP_NAME))
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.unminimize();
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => {
                        let st = app.state::<AppState>();
                        if let Ok(mut active) = st.streams.lock() {
                            *active = None;
                        }
                        if let Ok(mut mon) = st.monitor_stream.lock() {
                            *mon = None;
                        }
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            // Köşede duran, tıklanmayan, her zaman üstte küçük durum göstergesi
            let (ow, oh) = overlay_size("pill", false);
            let overlay = WebviewWindowBuilder::new(
                app,
                "overlay",
                WebviewUrl::App("index.html?overlay=1".into()),
            )
            .title(format!("{} Overlay", APP_NAME))
            .inner_size(ow, oh)
            .min_inner_size(16.0, 16.0)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .build()?;
            let _ = overlay.set_ignore_cursor_events(true);
            place_overlay(&overlay, "pill", "tr", false);
            fit_main_window(app);
            let st = app.state::<AppState>();
            spawn_usage_monitor(st.usage.clone(), st.usage_active.clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            // X'e basınca kapanmaz: tepsiye küçülür, ses motoru arkada çalışmaya devam eder.
            // Gerçek çıkış: sistem tepsisi simgesi > sağ tık > "Çıkış".
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_audio_devices,
            start_dsp_engine,
            stop_dsp_engine,
            update_dsp_config,
            get_telemetry,
            get_status,
            set_overlay_visible,
            set_overlay,
            install_virtual_mic,
            save_profiles,
            load_profiles,
            get_foreground_app,
            soundpad_load,
            soundpad_forget,
            soundpad_play,
            soundpad_stop,
            soundpad_stop_all,
            soundpad_playing,
            soundpad_set_master,
            soundpad_set_monitor,
        ])
        .run(tauri::generate_context!())
        .expect("Boveya Audio başlatılırken hata oluştu");
}
