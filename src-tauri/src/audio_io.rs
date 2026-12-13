use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, Sample, SampleFormat, SizedSample};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use crate::denoise::Denoiser;
use crate::dsp::{DspConfig, DspProcessor, TelemetryData};
use crate::soundpad::SharedMixer;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceListResponse {
    pub inputs: Vec<AudioDeviceInfo>,
    pub outputs: Vec<AudioDeviceInfo>,
}

pub fn enumerate_devices() -> DeviceListResponse {
    let host = cpal::default_host();
    let default_in = host
        .default_input_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();
    let default_out = host
        .default_output_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();

    let inputs = host
        .input_devices()
        .map(|devs| {
            devs.enumerate()
                .filter_map(|(idx, dev)| {
                    dev.name().ok().map(|name| AudioDeviceInfo {
                        id: format!("in-{idx}-{name}"),
                        is_default: name == default_in,
                        name,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let outputs = host
        .output_devices()
        .map(|devs| {
            devs.enumerate()
                .filter_map(|(idx, dev)| {
                    dev.name().ok().map(|name| AudioDeviceInfo {
                        id: format!("out-{idx}-{name}"),
                        is_default: name == default_out,
                        name,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    DeviceListResponse { inputs, outputs }
}

pub struct ActiveStreams {
    _in_stream: cpal::Stream,
    _out_stream: cpal::Stream,
}

// cpal::Stream, Windows'ta !Send işaretlidir; akışlar yalnızca Mutex içinde tutulur
// ve hiçbir zaman başka bir thread'den çağrılmaz (sadece drop edilir).
unsafe impl Send for ActiveStreams {}

type Ring = Arc<Mutex<VecDeque<f32>>>;

/// Kuyruk 120 ms'den uzarsa en eski örnekleri atar (tık sesi yerine gecikmeyi sınırlar).
fn trim_ring(q: &mut VecDeque<f32>, rate: f32) {
    let max_len = (rate * 0.12) as usize;
    let keep = (rate * 0.04) as usize;
    if q.len() > max_len {
        let drop_n = q.len() - keep;
        q.drain(..drop_n);
    }
}

fn strip_device_prefix<'a>(prefix: &str, id: &'a str) -> Option<&'a str> {
    let rest = id.strip_prefix(prefix)?.strip_prefix('-')?;
    let dash = rest.find('-')?;
    let digits = &rest[..dash];
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    Some(&rest[dash + 1..])
}

fn find_device(
    devices: impl Iterator<Item = cpal::Device>,
    prefix: &str,
    wanted: &str,
) -> Option<cpal::Device> {
    let wanted_name = strip_device_prefix(prefix, wanted);
    let mut fallback: Option<cpal::Device> = None;
    for (idx, dev) in devices.enumerate() {
        let Ok(name) = dev.name() else { continue };
        if format!("{prefix}-{idx}-{name}") == wanted {
            return Some(dev);
        }
        if fallback.is_none() && wanted_name == Some(name.as_str()) {
            fallback = Some(dev);
        }
    }
    fallback
}

#[allow(clippy::too_many_arguments)]
fn build_input<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    config: Arc<Mutex<DspConfig>>,
    config_ver: Arc<AtomicU64>,
    telemetry: Arc<Mutex<TelemetryData>>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let rate = cfg.sample_rate.0 as f32;
    let channels = cfg.channels as usize;
    let mut processor = DspProcessor::new(rate);
    let mut mono: Vec<f32> = Vec::with_capacity(4096);
    let mut local_cfg = config.lock().map(|g| g.clone()).unwrap_or_default();
    let mut last_ver = config_ver.load(Ordering::Acquire);
    processor.sync_filters(&local_cfg);

    device
        .build_input_stream(
            cfg,
            move |data: &[T], _: &cpal::InputCallbackInfo| {
                let started = Instant::now();
                mono.clear();
                mono.extend(data.chunks(channels.max(1)).map(|frame| {
                    frame.iter().map(|&x| f32::from_sample(x)).sum::<f32>()
                        / frame.len().max(1) as f32
                }));
                if mono.is_empty() {
                    return;
                }

                let v = config_ver.load(Ordering::Acquire);
                if v != last_ver {
                    if let Ok(cfg_guard) = config.try_lock() {
                        local_cfg = cfg_guard.clone();
                        last_ver = v;
                    }
                }
                processor.sync_filters(&local_cfg);
                let extra_ms = if local_cfg.noise.enabled && !local_cfg.master_bypass {
                    Denoiser::LATENCY_MS
                } else {
                    0.0
                };
                let mut tel = processor.process_buffer(&mut mono, &local_cfg);

                let queued = match ring.lock() {
                    Ok(mut q) => {
                        q.extend(mono.iter().copied());
                        trim_ring(&mut q, rate);
                        q.len()
                    }
                    Err(_) => 0,
                };

                let buf_ms = mono.len() as f32 / rate * 1000.0;
                tel.cpu_load_percent =
                    (started.elapsed().as_secs_f32() * 1000.0 / buf_ms.max(0.01) * 100.0)
                        .clamp(0.0, 100.0);
                tel.latency_ms = buf_ms + queued as f32 / rate * 1000.0 + extra_ms;
                if let Ok(mut g) = telemetry.try_lock() {
                    *g = tel;
                }
            },
            |err| eprintln!("Boveya Audio giriş akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Mikrofon akışı açılamadı: {e}"))
}

fn build_output<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    in_rate: f32,
    pad: SharedMixer,
) -> Result<cpal::Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = cfg.channels as usize;
    let out_rate = cfg.sample_rate.0 as f32;
    // Giriş ve çıkış örnekleme hızı farklıysa doğrusal interpolasyonla dönüştürür.
    let step = in_rate / cfg.sample_rate.0 as f32;
    let prime = (in_rate * 0.010) as usize; // 10 ms: küçük zamanlama farklarında çıtırtı olmasın
    let mut primed = false;
    let mut frac = 0.0_f32;
    let mut prev = 0.0_f32;
    let mut local_q: VecDeque<f32> = VecDeque::with_capacity(4096);

    device
        .build_output_stream(
            cfg,
            move |data: &mut [T], _: &cpal::OutputCallbackInfo| {
                let frames = data.len() / channels.max(1);
                let needed = (frames as f32 * step).ceil() as usize + 4;
                {
                    let mut q = match ring.lock() {
                        Ok(q) => q,
                        Err(_) => {
                            for d in data.iter_mut() {
                                *d = T::from_sample(0.0);
                            }
                            return;
                        }
                    };
                    if !primed && local_q.len() + q.len() >= prime {
                        primed = true;
                    }
                    if primed && local_q.len() < needed {
                        let want = (needed - local_q.len()).min(q.len());
                        local_q.extend(q.drain(..want));
                    }
                }

                // Soundpad sesleri işlenmiş mikrofon sesinin üzerine karıştırılır
                let mut pad_g = pad.try_lock().ok();
                for frame in data.chunks_mut(channels.max(1)) {
                    let sample = if primed && !local_q.is_empty() {
                        let next = local_q.front().copied().unwrap_or(prev);
                        let v = prev + (next - prev) * frac;
                        frac += step;
                        while frac >= 1.0 {
                            frac -= 1.0;
                            prev = local_q.pop_front().unwrap_or(prev);
                        }
                        v
                    } else {
                        // Veri bitti: sessizliğe geç ve yeniden dolmasını bekle
                        primed = false;
                        prev = 0.0;
                        frac = 0.0;
                        0.0
                    };
                    let pad_s = pad_g.as_mut().map(|m| m.next(out_rate)).unwrap_or(0.0);
                    let out = T::from_sample((sample + pad_s).clamp(-1.0, 1.0));
                    for ch in frame.iter_mut() {
                        *ch = out;
                    }
                }
            },
            |err| eprintln!("Boveya Audio çıkış akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Çıkış akışı açılamadı: {e}"))
}

pub fn start_duplex_engine(
    input_id: &str,
    output_id: &str,
    config: Arc<Mutex<DspConfig>>,
    config_ver: Arc<AtomicU64>,
    telemetry: Arc<Mutex<TelemetryData>>,
    pad: SharedMixer,
) -> Result<ActiveStreams, String> {
    let host = cpal::default_host();

    let in_device = host
        .input_devices()
        .ok()
        .and_then(|d| find_device(d, "in", input_id))
        .or_else(|| host.default_input_device())
        .ok_or_else(|| "Giriş mikrofonu bulunamadı. Windows Ayarlar > Gizlilik > Mikrofon bölümünden izinleri kontrol edin.".to_string())?;

    let out_device = host
        .output_devices()
        .ok()
        .and_then(|d| find_device(d, "out", output_id))
        .or_else(|| host.default_output_device())
        .ok_or_else(|| "Çıkış ses aygıtı bulunamadı.".to_string())?;

    let in_cfg = in_device
        .default_input_config()
        .map_err(|e| format!("Mikrofon ayarı okunamadı: {e}"))?;
    let out_cfg = out_device
        .default_output_config()
        .map_err(|e| format!("Çıkış ayarı okunamadı: {e}"))?;

    let in_rate = in_cfg.sample_rate().0 as f32;
    let ring: Ring = Arc::new(Mutex::new(VecDeque::with_capacity(48000)));

    let in_fmt = in_cfg.sample_format();
    let in_stream_cfg: cpal::StreamConfig = in_cfg.into();
    let in_stream = match in_fmt {
        SampleFormat::F32 => build_input::<f32>(&in_device, &in_stream_cfg, ring.clone(), config, config_ver, telemetry),
        SampleFormat::I16 => build_input::<i16>(&in_device, &in_stream_cfg, ring.clone(), config, config_ver, telemetry),
        SampleFormat::U16 => build_input::<u16>(&in_device, &in_stream_cfg, ring.clone(), config, config_ver, telemetry),
        SampleFormat::I32 => build_input::<i32>(&in_device, &in_stream_cfg, ring.clone(), config, config_ver, telemetry),
        other => Err(format!("Desteklenmeyen mikrofon formatı: {other:?}")),
    }?;

    let out_fmt = out_cfg.sample_format();
    let out_stream_cfg: cpal::StreamConfig = out_cfg.into();
    let out_stream = match out_fmt {
        SampleFormat::F32 => build_output::<f32>(&out_device, &out_stream_cfg, ring, in_rate, pad),
        SampleFormat::I16 => build_output::<i16>(&out_device, &out_stream_cfg, ring, in_rate, pad),
        SampleFormat::U16 => build_output::<u16>(&out_device, &out_stream_cfg, ring, in_rate, pad),
        SampleFormat::I32 => build_output::<i32>(&out_device, &out_stream_cfg, ring, in_rate, pad),
        other => Err(format!("Desteklenmeyen çıkış formatı: {other:?}")),
    }?;

    out_stream.play().map_err(|e| e.to_string())?;
    in_stream.play().map_err(|e| e.to_string())?;

    Ok(ActiveStreams {
        _in_stream: in_stream,
        _out_stream: out_stream,
    })
}

/// Soundpad seslerini kulaklığa/hoparlöre veren ikinci çıkış akışı
pub struct MonitorStream {
    _stream: cpal::Stream,
}
unsafe impl Send for MonitorStream {}

fn build_monitor<T>(device: &cpal::Device, cfg: &cpal::StreamConfig, mixer: SharedMixer) -> Result<cpal::Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = cfg.channels as usize;
    let rate = cfg.sample_rate.0 as f32;
    device
        .build_output_stream(
            cfg,
            move |data: &mut [T], _: &cpal::OutputCallbackInfo| {
                let mut g = mixer.try_lock().ok();
                for frame in data.chunks_mut(channels.max(1)) {
                    let s = g.as_mut().map(|m| m.next(rate)).unwrap_or(0.0).clamp(-1.0, 1.0);
                    let v = T::from_sample(s);
                    for ch in frame.iter_mut() {
                        *ch = v;
                    }
                }
            },
            |err| eprintln!("Boveya Audio kulaklık akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Kulaklık çıkışı açılamadı: {e}"))
}

pub fn start_monitor(output_id: &str, mixer: SharedMixer) -> Result<MonitorStream, String> {
    let host = cpal::default_host();
    let dev = host
        .output_devices()
        .ok()
        .and_then(|d| find_device(d, "out", output_id))
        .or_else(|| host.default_output_device())
        .ok_or_else(|| "Kulaklık için çıkış aygıtı bulunamadı.".to_string())?;
    let cfg = dev.default_output_config().map_err(|e| format!("Çıkış ayarı okunamadı: {e}"))?;
    let fmt = cfg.sample_format();
    let scfg: cpal::StreamConfig = cfg.into();
    let stream = match fmt {
        SampleFormat::F32 => build_monitor::<f32>(&dev, &scfg, mixer),
        SampleFormat::I16 => build_monitor::<i16>(&dev, &scfg, mixer),
        SampleFormat::U16 => build_monitor::<u16>(&dev, &scfg, mixer),
        SampleFormat::I32 => build_monitor::<i32>(&dev, &scfg, mixer),
        other => Err(format!("Desteklenmeyen çıkış formatı: {other:?}")),
    }?;
    stream.play().map_err(|e| e.to_string())?;
    Ok(MonitorStream { _stream: stream })
}

#[cfg(test)]
mod tests {
    use super::strip_device_prefix;

    #[test]
    fn strips_device_prefix_and_preserves_hyphenated_names() {
        assert_eq!(
            strip_device_prefix("in", "in-2-Mikrofon (HyperX SoloCast)"),
            Some("Mikrofon (HyperX SoloCast)")
        );
        assert_eq!(
            strip_device_prefix("out", "out-14-CABLE Input (VB-Audio Virtual Cable)"),
            Some("CABLE Input (VB-Audio Virtual Cable)")
        );
        assert_eq!(strip_device_prefix("in", "out-0-Foo"), None);
        assert_eq!(strip_device_prefix("in", "in-abc-Foo"), None);
    }

    #[test]
    fn matches_shifted_index_device_by_name_fallback() {
        let devices = ["Realtek Mic", "CABLE Output (VB-Audio)", "HyperX SoloCast"];
        let find = |prefix: &str, wanted: &str| -> Option<usize> {
            let wanted_name = strip_device_prefix(prefix, wanted);
            let mut fallback = None;
            for (idx, name) in devices.iter().enumerate() {
                if format!("{prefix}-{idx}-{name}") == wanted {
                    return Some(idx);
                }
                if fallback.is_none() && wanted_name == Some(*name) {
                    fallback = Some(idx);
                }
            }
            fallback
        };
        assert_eq!(find("in", "in-0-HyperX SoloCast"), Some(2));
        assert_eq!(find("in", "in-1-CABLE Output (VB-Audio)"), Some(1));
        assert_eq!(find("in", "in-0-Missing Mic"), None);
    }
}
