import React, { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AlertTriangle } from "lucide-react";
import { ProfileDialog } from "./components/ProfileDialog";
import { SetupWizard } from "./components/SetupWizard";
import { Header, View } from "./components/Header";
import { prettyDevice, isVirtualMicOut } from "./lib/deviceName";
import { resetTelemetry, setTelemetry } from "./lib/telemetryStore";
import { DEFAULT_PRESETS, withPro } from "./presets/defaultPresets";
import {
  AutoRule,
  DeviceListResponse,
  DspConfig,
  DspPreset,
  OverlayCorner,
  OverlayStyle,
  TelemetryData,
} from "./types/dsp";
import { Studio } from "./studio/Studio";
import { Soundpad } from "./soundpad/Soundpad";
import { useSoundpad } from "./soundpad/useSoundpad";

const isTauriEnv = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_KEY = "boveya-settings-v2";
interface Saved {
  config?: DspConfig;
  presetId?: string;
  input?: string;
  output?: string;
  overlayOn?: boolean;
  overlayStyle?: OverlayStyle;
  overlayCorner?: OverlayCorner;
  overlayCpu?: boolean;
  autoStart?: boolean;
}
const loadSaved = (): Saved => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
};
const SAVED = loadSaved();

const stripDevicePrefix = (prefix: string, id?: string): string | undefined => {
  if (!id) return undefined;
  const m = id.match(new RegExp(`^${prefix}-\\d+-(.+)$`));
  return m ? m[1] : undefined;
};

const matchSavedDevice = (
  list: DeviceListResponse["inputs"],
  prefix: "in" | "out",
  savedId?: string
) => {
  if (!savedId) return undefined;
  const exact = list.find((d) => d.id === savedId);
  if (exact) return exact;
  const name = stripDevicePrefix(prefix, savedId);
  return name ? list.find((d) => d.name === name) : undefined;
};

/** Zarif ve hızlı açılış ekranı */
const Splash: React.FC = () => {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), 760);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <div aria-hidden className="splash pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-nardo-950">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span className="splash-ring absolute inset-0 rounded-full border border-orange-400/55" />
        <span className="splash-ring r2 absolute inset-0 rounded-full border border-orange-400/35" />
        <img src="/logo.svg" alt="" className="splash-logo h-14 w-14 rounded-2xl shadow-lg shadow-black/50" draggable={false} />
      </div>
      <div className="mt-5 flex items-center gap-2 text-[15px] tracking-tight text-zinc-100">
        <b className="font-semibold">Boveya</b>
        <span className="font-light text-zinc-400">Audio</span>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-orange-300">v1.0.1</span>
      </div>
      <div className="mt-4 h-[2px] w-24 overflow-hidden rounded-full bg-white/10">
        <div className="splash-bar h-full bg-orange-400" />
      </div>
    </div>
  );
};

export default function App() {
  const [presets, setPresets] = useState<DspPreset[]>(DEFAULT_PRESETS);
  const [activePresetId, setActivePresetId] = useState<string>(SAVED.presetId ?? DEFAULT_PRESETS[0].id);
  const [config, setConfig] = useState<DspConfig>(() =>
    withPro(SAVED.config ? { ...DEFAULT_PRESETS[0].config, ...SAVED.config } : DEFAULT_PRESETS[0].config)
  );
  const [overlayStyle, setOverlayStyle] = useState<OverlayStyle>(SAVED.overlayStyle ?? "pill");
  const [overlayCorner, setOverlayCorner] = useState<OverlayCorner>(SAVED.overlayCorner ?? "tr");
  const [overlayCpu, setOverlayCpu] = useState<boolean>(SAVED.overlayCpu ?? false);
  const [autoStart, setAutoStart] = useState<boolean>(SAVED.autoStart ?? false);
  const [dialog, setDialog] = useState(false);

  const SETUP_KEY = "boveya-setup-v1";
  const [wizard, setWizard] = useState<boolean>(() => {
    try { return isTauriEnv() && !localStorage.getItem(SETUP_KEY); } catch { return false; }
  });
  useEffect(() => {
    const open = () => setWizard(true);
    window.addEventListener("boveya-open-setup", open);
    return () => window.removeEventListener("boveya-open-setup", open);
  }, []);
  const closeWizard = useCallback(() => {
    try { localStorage.setItem(SETUP_KEY, "1"); } catch { /* yoksay */ }
    setWizard(false);
  }, []);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [view, setView] = useState<View>("studio");
  const onToggleMute = useCallback(() => setConfig((p) => ({ ...p, mute: !p.mute })), []);
  const sp = useSoundpad(onToggleMute, view === "soundpad");

  const [fit, setFit] = useState(1);
  useEffect(() => {
    const calc = () => setFit(Math.max(0.74, Math.min(1.35, Math.min(window.innerWidth / 1100, window.innerHeight / 700))));
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  const [autoOn, setAutoOn] = useState<boolean>(() => {
    try { return localStorage.getItem("boveya-pro-auto") === "1"; } catch { return false; }
  });
  const [rules, setRules] = useState<AutoRule[]>(() => {
    try { return JSON.parse(localStorage.getItem("boveya-pro-rules") || "[]"); } catch { return []; }
  });
  const [currentExe, setCurrentExe] = useState("");
  const [overlayOn, setOverlayOn] = useState<boolean>(SAVED.overlayOn ?? true);

  const [devices, setDevices] = useState<DeviceListResponse>({
    inputs: [{ id: "default-in", name: "Varsayılan Mikrofon (Sistem)", isDefault: true }],
    outputs: [{ id: "default-out", name: "CABLE Input (VB-Audio Virtual Cable)", isDefault: true }],
  });
  const [selectedInput, setSelectedInput] = useState<string>(SAVED.input ?? "default-in");
  const [selectedOutput, setSelectedOutput] = useState<string>(SAVED.output ?? "default-out");

  const simPhaseRef = useRef<number>(0);
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    const init = async () => {
      if (!isTauriEnv()) return;
      try {
        const devList = await invoke<DeviceListResponse>("list_audio_devices");
        if (devList.inputs.length > 0) {
          setDevices(devList);
          const defIn = devList.inputs.find((d) => d.isDefault) || devList.inputs[0];
          const defOut = devList.outputs.find((d) => d.isDefault) || devList.outputs[0];
          const savedIn = matchSavedDevice(devList.inputs, "in", SAVED.input);
          const savedOut = matchSavedDevice(devList.outputs, "out", SAVED.output);
          const cable = devList.outputs.find((d) => isVirtualMicOut(d.name) || /voicemeeter/i.test(d.name));
          const chosenIn = savedIn || defIn;
          const chosenOut = savedOut || cable || defOut;
          if (chosenIn) setSelectedInput(chosenIn.id);
          if (chosenOut) setSelectedOutput(chosenOut.id);
          if (SAVED.autoStart && chosenIn && chosenOut) {
            try {
              await invoke("start_dsp_engine", {
                inputId: chosenIn.id,
                outputId: chosenOut.id,
                config: configRef.current,
              });
              setIsRunning(true);
            } catch (err) {
              setErrorMsg(String(err));
            }
          }
        }
        const saved = await invoke<DspPreset[]>("load_profiles");
        if (saved && saved.length > 0) {
          setPresets([...DEFAULT_PRESETS, ...saved]);
        }
      } catch (err) {
        console.warn("Tauri cihaz listesi alınamadı:", err);
      }
    };
    init();
  }, []);

  // Ayarları ses motoruna rAF ile birleştirerek gönder (60Hz tavan)
  const rafCfgRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isTauriEnv()) return;
    if (rafCfgRef.current !== null) cancelAnimationFrame(rafCfgRef.current);
    rafCfgRef.current = requestAnimationFrame(() => {
      rafCfgRef.current = null;
      invoke("update_dsp_config", { config: configRef.current }).catch(() => {});
    });
    return () => {
      if (rafCfgRef.current !== null) {
        cancelAnimationFrame(rafCfgRef.current);
        rafCfgRef.current = null;
      }
    };
  }, [config]);

  useEffect(() => {
    if (isTauriEnv()) {
      invoke("set_overlay_visible", { visible: overlayOn }).catch(() => {});
    }
  }, [overlayOn]);

  useEffect(() => {
    if (isTauriEnv()) {
      invoke("set_overlay", { style: overlayStyle, corner: overlayCorner, showCpu: overlayCpu }).catch(() => {});
    }
  }, [overlayStyle, overlayCorner, overlayCpu]);

  // Ayarları disk/localStorage'a 300ms gecikmeli kaydet
  const savePayloadRef = useRef<Saved>({});
  savePayloadRef.current = {
    config,
    presetId: activePresetId,
    input: selectedInput,
    output: selectedOutput,
    overlayOn,
    overlayStyle,
    overlayCorner,
    overlayCpu,
    autoStart,
  };
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(savePayloadRef.current));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [config, activePresetId, selectedInput, selectedOutput, overlayOn, overlayStyle, overlayCorner, overlayCpu, autoStart]);

  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(savePayloadRef.current));
      } catch {}
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, []);

  // Telemetri yoklaması yalnızca external store'u günceller — App yeniden çizilmez
  useEffect(() => {
    if (!isRunning) {
      resetTelemetry();
      return;
    }
    const timer = setInterval(async () => {
      if (document.hidden) return;
      if (isTauriEnv()) {
        try {
          const data = await invoke<TelemetryData>("get_telemetry");
          setTelemetry(data);
          return;
        } catch {}
      }
      simPhaseRef.current += 0.16;
      const cfg = configRef.current;
      const t = simPhaseRef.current;
      const rawLevel = -24 + Math.sin(t) * 9 + Math.cos(t * 2.3) * 4;
      const inDb = Math.max(-60, Math.min(0, rawLevel + cfg.inputGainDb));
      const gateOpen = !cfg.gate.enabled || inDb >= cfg.gate.thresholdDb;
      const gr =
        !cfg.masterBypass && cfg.compressor.enabled && gateOpen && inDb > cfg.compressor.thresholdDb
          ? (inDb - cfg.compressor.thresholdDb) * (1 - 1 / cfg.compressor.ratio)
          : 0;
      const outDb = gateOpen
        ? Math.min(
            cfg.limiter.enabled ? cfg.limiter.ceilingDb : 0,
            inDb - gr + (cfg.compressor.enabled ? cfg.compressor.makeupDb : 0) + cfg.outputGainDb
          )
        : -60;

      const spectrum = Array.from({ length: 32 }, (_, idx) => {
        if (!gateOpen) return 0.04;
        const energy = Math.max(0.06, (inDb + 60) / 60);
        const shape = Math.exp(-Math.pow((idx - 7) / 9, 2)) * 0.75 + 0.25;
        const jitter = 0.82 + 0.18 * Math.sin(t * 1.9 + idx * 0.6);
        return Math.min(1, energy * shape * jitter);
      });

      setTelemetry({
        inputPeakDb: inDb,
        outputPeakDb: outDb,
        gainReductionDb: gr,
        gateOpen,
        cpuLoadPercent: 0.8,
        latencyMs: 5.3,
        spectrum,
      });
    }, 50);

    return () => clearInterval(timer);
  }, [isRunning]);

  const refreshDevices = useCallback(async () => {
    if (!isTauriEnv()) return;
    try {
      const devList = await invoke<DeviceListResponse>("list_audio_devices");
      if (devList.inputs.length > 0) {
        setDevices(devList);
        setSelectedInput((cur) => matchSavedDevice(devList.inputs, "in", cur)?.id ?? devList.inputs.find((d) => d.isDefault)?.id ?? devList.inputs[0].id);
        setSelectedOutput((cur) => matchSavedDevice(devList.outputs, "out", cur)?.id ?? devList.outputs.find((d) => d.isDefault)?.id ?? devList.outputs[0]?.id ?? cur);
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  }, []);

  // Motor çalışırken giriş/çıkış değişirse kesintisiz yeniden bağlan
  const firstDev = useRef(true);
  useEffect(() => {
    if (firstDev.current) {
      firstDev.current = false;
      return;
    }
    if (isRunning && isTauriEnv()) {
      invoke("start_dsp_engine", { inputId: selectedInput, outputId: selectedOutput, config: configRef.current }).catch((err) => {
        setErrorMsg(String(err));
        setIsRunning(false);
      });
    }
  }, [selectedInput, selectedOutput]); // eslint-disable-line react-hooks/exhaustive-deps

  const [starting, setStarting] = useState(false);
  const handleToggleEngine = useCallback(async () => {
    const next = !isRunning;
    if (next) setStarting(true);
    const t0 = Date.now();
    if (isTauriEnv()) {
      try {
        if (next) {
          await invoke("start_dsp_engine", {
            inputId: selectedInput,
            outputId: selectedOutput,
            config: configRef.current,
          });
        } else {
          await invoke("stop_dsp_engine");
        }
      } catch (err) {
        console.error("DSP motor hatası:", err);
        setErrorMsg(String(err));
        setIsRunning(false);
        setStarting(false);
        return false;
      }
    }
    if (next) {
      const wait = 360 - (Date.now() - t0);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setStarting(false);
    }
    setErrorMsg("");
    setIsRunning(next);
    return true;
  }, [isRunning, selectedInput, selectedOutput]);

  const wizardFinish = async () => {
    const vOut = devices.outputs.find((d) => isVirtualMicOut(d.name));
    const outId = vOut ? vOut.id : selectedOutput;
    setSelectedOutput(outId);
    closeWizard();
    if (isTauriEnv()) {
      try {
        if (isRunning) await invoke("stop_dsp_engine");
        await invoke("start_dsp_engine", { inputId: selectedInput, outputId: outId, config: configRef.current });
        setErrorMsg("");
        setIsRunning(true);
      } catch (err) {
        setErrorMsg(String(err));
        setIsRunning(false);
      }
    }
  };

  // ── Ortamı dinle: sessiz ortamın seviyesini ölç, gate eşiğini ona göre ayarla ──
  const [cal, setCal] = useState<{ active: boolean; progress: number; msg: string }>({
    active: false,
    progress: 0,
    msg: "",
  });

  const calibrateGate = useCallback(async (seconds: 3 | 5) => {
    if (cal.active) return;
    setCal({ active: true, progress: 0, msg: "" });
    if (!isRunning) {
      const ok = await handleToggleEngine();
      if (!ok) {
        setCal({ active: false, progress: 0, msg: "Ses motoru başlatılamadı. Ayrıntı için hata mesajını inceleyin." });
        return;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    const samples: number[] = [];
    const t0 = performance.now();
    while (performance.now() - t0 < seconds * 1000) {
      try {
        const t = isTauriEnv()
          ? await invoke<TelemetryData>("get_telemetry")
          : { inputPeakDb: -52 + Math.random() * 4 };
        samples.push(t.inputPeakDb);
      } catch {}
      setCal({ active: true, progress: (performance.now() - t0) / (seconds * 1000), msg: "" });
      await new Promise((r) => setTimeout(r, 50));
    }
    if (samples.length < 5) {
      setCal({ active: false, progress: 0, msg: "Ölçüm alınamadı. Mikrofon girişini kontrol edin." });
      return;
    }
    samples.sort((a, b) => a - b);
    const noise = samples[Math.floor(samples.length * 0.9)];
    const thr = Math.round(Math.max(-70, Math.min(-20, noise + 5)));
    setConfig((p) => ({ ...p, gate: { ...p.gate, enabled: true, thresholdDb: thr } }));
    setCal({
      active: false,
      progress: 1,
      msg:
        noise > -25
          ? `Ortam gürültüsü yüksek (${noise.toFixed(0)} dB). Gate eşiği ${thr} dB olarak ayarlandı.`
          : `Ortam seviyesi ${noise.toFixed(0)} dB ölçüldü. Gate eşiği ${thr} dB olarak ayarlandı.`,
    });
  }, [cal.active, isRunning, handleToggleEngine]);

  const handleSelectPreset = useCallback((preset: DspPreset) => {
    setActivePresetId(preset.id);
    setConfig((prev) => withPro({ ...DEFAULT_PRESETS[0].config, ...JSON.parse(JSON.stringify(preset.config)), mute: prev.mute }));
  }, []);

  const selectRef = useRef(handleSelectPreset);
  selectRef.current = handleSelectPreset;
  const presetsRef = useRef(presets);
  presetsRef.current = presets;
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  useEffect(() => {
    try {
      localStorage.setItem("boveya-pro-auto", autoOn ? "1" : "0");
      localStorage.setItem("boveya-pro-rules", JSON.stringify(rules));
    } catch {}
  }, [autoOn, rules]);

  // Ön plandaki uygulamayı izler; otomatik profil açıksa pencere gizliyken de çalışır
  useEffect(() => {
    if (!isTauriEnv()) return;
    let last = "";
    const id = window.setInterval(async () => {
      const hasRules = autoOn && rulesRef.current.length > 0;
      if (document.hidden && !hasRules) return;
      const exe = await invoke<string | null>("get_foreground_app").catch(() => null);
      if (!exe || exe === last) return;
      last = exe;
      setCurrentExe(exe);
      if (!autoOn) return;
      const rule = rulesRef.current.find((r) => r.exe === exe);
      const preset = rule && presetsRef.current.find((p) => p.id === rule.presetId);
      if (preset) selectRef.current(preset);
    }, autoOn ? 2000 : 1500);
    return () => window.clearInterval(id);
  }, [autoOn]);

  const persistCustom = async (list: DspPreset[]) => {
    if (isTauriEnv()) {
      const customOnly = list.filter((p) => p.id.startsWith("custom-"));
      await invoke("save_profiles", { profiles: customOnly }).catch((e) => setErrorMsg(`Profil kaydedilemedi: ${e}`));
    } else {
      try {
        localStorage.setItem("boveya-mic-custom", JSON.stringify(list.filter((p) => p.id.startsWith("custom-"))));
      } catch {}
    }
  };

  const saveNewPreset = async (name: string) => {
    const newPreset: DspPreset = {
      id: `custom-${Date.now()}`,
      name,
      tag: "ÖZEL",
      description: "Kullanıcı tarafından kaydedilen ses işleme ayarı.",
      config: JSON.parse(JSON.stringify(config)),
    };
    const updated = [...presets, newPreset];
    setPresets(updated);
    setActivePresetId(newPreset.id);
    await persistCustom(updated);
  };

  const updatePreset = async () => {
    const updated = presets.map((p) => (p.id === activePresetId ? { ...p, config: JSON.parse(JSON.stringify(config)) } : p));
    setPresets(updated);
    await persistCustom(updated);
  };

  const deletePreset = async () => {
    const updated = presets.filter((p) => p.id !== activePresetId);
    setPresets(updated);
    await persistCustom(updated);
    handleSelectPreset(DEFAULT_PRESETS[0]);
  };

  const activeCustomMic = presets.find((p) => p.id === activePresetId && p.id.startsWith("custom-"));
  const handleToggleBypass = useCallback(() => setConfig((prev) => ({ ...prev, masterBypass: !prev.masterBypass })), []);
  const handleOpenDialog = useCallback(() => setDialog(true), []);
  const handleReset = useCallback(() => handleSelectPreset(DEFAULT_PRESETS[0]), [handleSelectPreset]);
  const handleAutoToggle = useCallback(() => setAutoOn((v) => !v), []);

  return (
    <div className="flex flex-col overflow-hidden bg-nardo-950 text-zinc-100" style={{ zoom: fit, width: `${100 / fit}vw`, height: `${100 / fit}vh` }}>
      <Splash />
      <Header
        view={view}
        onView={setView}
        isRunning={isRunning}
        starting={starting}
        masterBypass={config.masterBypass}
        presets={presets}
        activePresetId={activePresetId}
        muted={config.mute}
        onToggleMute={onToggleMute}
        overlayOn={overlayOn}
        overlayStyle={overlayStyle}
        overlayCorner={overlayCorner}
        autoStart={autoStart}
        overlayCpu={overlayCpu}
        onOverlayCpu={setOverlayCpu}
        onOverlayOn={setOverlayOn}
        onOverlayStyle={setOverlayStyle}
        onOverlayCorner={setOverlayCorner}
        onAutoStart={setAutoStart}
        onToggleEngine={handleToggleEngine}
        onToggleBypass={handleToggleBypass}
        onSelectPreset={handleSelectPreset}
        onSaveCustomPreset={handleOpenDialog}
        onReset={handleReset}
      />

      <SetupWizard
        open={wizard}
        devices={devices}
        input={selectedInput}
        output={selectedOutput}
        desktop={isTauriEnv()}
        onInput={setSelectedInput}
        onOutput={setSelectedOutput}
        onRefresh={refreshDevices}
        onFinish={wizardFinish}
        onClose={closeWizard}
      />
      <ProfileDialog
        open={dialog}
        title="Profili kaydet"
        defaultName="Özel Profilim"
        activeCustomName={activeCustomMic?.name}
        onSaveNew={saveNewPreset}
        onUpdate={updatePreset}
        onDelete={deletePreset}
        onClose={() => setDialog(false)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {errorMsg && (
          <div className="mx-3 mt-3 flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span className="flex-1">{errorMsg}</span>
            <button className="text-red-300 hover:text-white" onClick={() => setErrorMsg("")}>Kapat</button>
          </div>
        )}
        <div className={view === "studio" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <Studio
            config={config}
            setConfig={setConfig}
            isRunning={isRunning}
            devices={devices}
            selectedInput={selectedInput}
            selectedOutput={selectedOutput}
            onInput={setSelectedInput}
            onOutput={setSelectedOutput}
            onRefreshDevices={refreshDevices}
            cal={cal}
            onCalibrate={calibrateGate}
            autoOn={autoOn}
            onAutoToggle={handleAutoToggle}
            rules={rules}
            onRules={setRules}
            presets={presets}
            currentExe={currentExe}
          />
        </div>
        {view === "soundpad" && <Soundpad sp={sp} outputs={devices.outputs} engineOn={isRunning} prettyDevice={prettyDevice} />}
      </div>
    </div>
  );
}
