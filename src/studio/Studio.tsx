import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, ChevronDown, Undo2, Redo2, Radio, RefreshCw, GripVertical } from "lucide-react";
import { AutoRule, DeviceListResponse, DspConfig, DspPreset } from "../types/dsp";
import { DEFAULT_PRESETS, withPro } from "../presets/defaultPresets";
import { VisualizerCanvas } from "../components/VisualizerCanvas";
import { AutoProfile } from "../components/AutoProfile";
import { isVirtualMicOut, prettyDevice } from "../lib/deviceName";
import { getIn, setIn } from "../lib/path";
import { useTelemetry } from "../lib/telemetryStore";
import { EqEditor } from "./EqEditor";
import { Knob } from "./Knob";
import { LedMeter } from "./LedMeter";
import { TransferCurve } from "./TransferCurve";
import { FIXED_BOTTOM, FIXED_TOP, fullOrder, MODULES, ModuleDef, Param } from "./schema";

const CORE_DESC: Record<string, string> = {
  gate: "Ses eşiğin altına inince çıkışı kısar. Konuşmadığınızda klavye ve fan sesini duyurmaz.",
  comp: "Yüksek ve alçak sesler arasındaki farkı daraltır; ses seviyesi dengeli kalır.",
  limiter: "Çıkışın belirlenen tavanı aşmasını engeller; ani yükselmelerde sesi korur.",
};
const CORE_MOVABLE = ["eq", "gate", "deesser", "comp"];

interface Props {
  config: DspConfig;
  setConfig: React.Dispatch<React.SetStateAction<DspConfig>>;
  isRunning: boolean;
  devices: DeviceListResponse;
  selectedInput: string;
  selectedOutput: string;
  onInput: (v: string) => void;
  onOutput: (v: string) => void;
  onRefreshDevices: () => Promise<void>;
  cal: { active: boolean; progress: number; msg: string };
  onCalibrate: (s: 3 | 5) => void;
  autoOn: boolean;
  onAutoToggle: () => void;
  rules: AutoRule[];
  onRules: (r: AutoRule[]) => void;
  presets: DspPreset[];
  currentExe: string;
}

const Toggle: React.FC<{ on: boolean; onClick: () => void; label: string }> = ({ on, onClick, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={onClick}
    className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full transition-colors ${on ? "bg-orange-500" : "bg-white/10"}`}
  >
    <span className={`absolute top-[3px] h-3 w-3 rounded-full transition-all ${on ? "left-[17px] bg-nardo-950" : "left-[3px] bg-zinc-400"}`} />
  </button>
);

const DEFAULTS = withPro(DEFAULT_PRESETS[0].config);

const formatRowBadge = (id: string, cfg: DspConfig): string => {
  switch (id) {
    case "noise":
      return `%${Math.round(cfg.noise.strength * 100)}`;
    case "hpf":
      return `${Math.round(cfg.hpf.cutoffHz)} Hz`;
    case "eq":
      return `${cfg.eq.bands.filter((b) => b.enabled !== false).length} bant`;
    case "gate":
      return `${Math.round(cfg.gate.thresholdDb)} dB`;
    case "deesser":
      return `${(cfg.deEsser.freqHz / 1000).toFixed(1)} kHz`;
    case "comp":
      return `${cfg.compressor.ratio.toFixed(1)}:1`;
    case "limiter":
      return `${cfg.limiter.ceilingDb.toFixed(1)} dB`;
    case "output":
      return `${cfg.outputGainDb > 0 ? "+" : ""}${cfg.outputGainDb.toFixed(1)} dB`;
    default:
      return "";
  }
};

const StudioMeterRail: React.FC<{
  isRunning: boolean;
  masterBypass: boolean;
  inputGainDb: number;
  outputGainDb: number;
  onGainChange: (path: "inputGainDb" | "outputGainDb", val: number) => void;
}> = React.memo(({ isRunning, masterBypass, inputGainDb, outputGainDb, onGainChange }) => {
  const telemetry = useTelemetry();

  return (
    <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
      <div className="pro-inset flex justify-around px-2 py-3">
        <LedMeter label="Giriş" db={telemetry.inputPeakDb} />
        <LedMeter label="GR" db={telemetry.gainReductionDb} reduction />
        <LedMeter label="Çıkış" db={telemetry.outputPeakDb} />
      </div>

      <div className="pro-inset h-24 shrink-0 overflow-hidden">
        <VisualizerCanvas
          spectrum={telemetry.spectrum}
          eqSpectrum={telemetry.eqSpectrum}
          isRunning={isRunning}
          masterBypass={masterBypass}
        />
      </div>

      <dl className="pro-card space-y-1.5 px-3 py-2.5 text-[11.5px]">
        <div className="flex items-center justify-between">
          <dt className="text-zinc-500">Gecikme</dt>
          <dd className="font-medium tabular-nums text-zinc-200">{isRunning ? `${telemetry.latencyMs.toFixed(1)} ms` : "—"}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-zinc-500">DSP Yükü</dt>
          <dd className="font-medium tabular-nums text-zinc-200">{isRunning ? `%${telemetry.cpuLoadPercent.toFixed(1)}` : "—"}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-zinc-500">Gate</dt>
          <dd className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${isRunning && telemetry.gateOpen ? "bg-[rgb(var(--sage))]" : "bg-zinc-600"}`} />
            <span className={isRunning && telemetry.gateOpen ? "font-medium text-[rgb(var(--sage))]" : "text-zinc-500"}>
              {isRunning ? (telemetry.gateOpen ? "açık" : "kapalı") : "beklemede"}
            </span>
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex justify-between border-t border-white/[0.06] pt-3.5">
        <Knob
          size={58}
          label="Pre-Amp"
          value={inputGainDb}
          min={-18}
          max={24}
          step={0.5}
          valueText={`${inputGainDb > 0 ? "+" : ""}${inputGainDb.toFixed(1)} dB`}
          def={DEFAULTS.inputGainDb}
          onChange={(v) => onGainChange("inputGainDb", v)}
        />
        <Knob
          size={58}
          label="Master"
          value={outputGainDb}
          min={-18}
          max={18}
          step={0.5}
          valueText={`${outputGainDb > 0 ? "+" : ""}${outputGainDb.toFixed(1)} dB`}
          def={DEFAULTS.outputGainDb}
          onChange={(v) => onGainChange("outputGainDb", v)}
        />
      </div>
    </aside>
  );
});

export const Studio: React.FC<Props> = (props) => {
  const { config, setConfig, isRunning, devices } = props;
  const off = config.masterBypass;
  const [selected, setSelected] = useState("eq");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const order = fullOrder(config.pro.order);
  const coreMovable = useMemo(() => order.filter((id) => CORE_MOVABLE.includes(id)), [order]);

  const get = (path: string) => getIn(config, path);
  const put = useCallback((path: string, v: unknown) => setConfig((c) => setIn(c, path, v)), [setConfig]);
  const isOn = (m: ModuleDef) => (m.enabledPath ? !!get(m.enabledPath) : true);

  // ── Geri al / yinele ──
  const hist = useRef({ past: [] as DspConfig[], future: [] as DspConfig[], base: config, timer: 0, skip: false });
  const [, bump] = useState(0);
  useEffect(() => {
    const h = hist.current;
    if (h.skip) {
      h.skip = false;
      h.base = config;
      return;
    }
    window.clearTimeout(h.timer);
    h.timer = window.setTimeout(() => {
      if (h.base !== config) {
        h.past.push(h.base);
        if (h.past.length > 80) h.past.shift();
        h.future = [];
        h.base = config;
        bump((n) => n + 1);
      }
    }, 450);
    return () => window.clearTimeout(h.timer);
  }, [config]);

  const flush = useCallback(() => {
    const h = hist.current;
    window.clearTimeout(h.timer);
    if (h.base !== config) {
      h.past.push(h.base);
      h.base = config;
    }
  }, [config]);

  const undo = useCallback(() => {
    flush();
    const h = hist.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(config);
    h.skip = true;
    setConfig(prev);
    bump((n) => n + 1);
  }, [config, flush, setConfig]);

  const redo = useCallback(() => {
    const h = hist.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(config);
    h.skip = true;
    setConfig(next);
    bump((n) => n + 1);
  }, [config, setConfig]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "z" && !e.shiftKey) {
          e.preventDefault();
          undo();
        } else if (k === "y" || (k === "z" && e.shiftKey)) {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // ── A/B karşılaştırma ──
  const [slot, setSlot] = useState<"A" | "B">("A");
  const slots = useRef<{ A: DspConfig | null; B: DspConfig | null }>({ A: null, B: null });
  const switchSlot = () => {
    const next = slot === "A" ? "B" : "A";
    slots.current[slot] = config;
    const target = slots.current[next] ?? config;
    flush();
    hist.current.skip = true;
    setConfig(target);
    setSlot(next);
  };

  // Sürükle-bırak ve oklarla çekirdek modül sırasını güncelle
  const move = (id: string, dir: -1 | 1) => {
    const i = coreMovable.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= coreMovable.length) return;
    const nextCore = [...coreMovable];
    [nextCore[i], nextCore[j]] = [nextCore[j], nextCore[i]];
    const rest = order.filter((s) => !CORE_MOVABLE.includes(s));
    put("pro.order", [...nextCore, ...rest]);
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const nextCore = coreMovable.filter((s) => s !== dragId);
    const targetIdx = nextCore.indexOf(targetId);
    if (targetIdx === -1) return;
    nextCore.splice(targetIdx, 0, dragId);
    const rest = order.filter((s) => !CORE_MOVABLE.includes(s));
    put("pro.order", [...nextCore, ...rest]);
    setDragId(null);
    setDropTarget(null);
  };

  const handleRefreshDevices = async () => {
    setRefreshing(true);
    await props.onRefreshDevices();
    setTimeout(() => setRefreshing(false), 350);
  };

  const handleGainChange = useCallback(
    (path: "inputGainDb" | "outputGainDb", val: number) => put(path, val),
    [put]
  );

  const selectedOutDevice = devices.outputs.find((d) => d.id === props.selectedOutput);
  const cableReady = selectedOutDevice ? isVirtualMicOut(selectedOutDevice.name) : false;

  const row = (id: string, movable: boolean) => {
    const m = MODULES[id];
    const on = isOn(m) && !off;
    const active = selected === id;
    const badge = formatRowBadge(id, config);
    const isDropOver = movable && dropTarget === id && dragId !== id;

    return (
      <div
        key={id}
        draggable={movable}
        onDragStart={() => movable && setDragId(id)}
        onDragOver={(e) => {
          if (!movable) return;
          e.preventDefault();
          if (dropTarget !== id) setDropTarget(id);
        }}
        onDragLeave={() => dropTarget === id && setDropTarget(null)}
        onDrop={() => movable && dropOn(id)}
        onDragEnd={() => {
          setDragId(null);
          setDropTarget(null);
        }}
        className={`group relative flex items-center gap-1.5 rounded-lg py-[5px] pl-1.5 pr-1.5 transition ${
          active ? "bg-white/[0.065] ring-1 ring-white/[0.06]" : "hover:bg-white/[0.03]"
        } ${dragId === id ? "opacity-40" : ""} ${isDropOver ? "border-t-2 border-orange-400" : ""}`}
      >
        {active && <span className="absolute -left-2.5 top-1.5 bottom-1.5 w-[2px] rounded-full bg-orange-400" />}
        {m.enabledPath ? (
          <button
            type="button"
            role="switch"
            aria-checked={isOn(m)}
            aria-label={`${m.title} aç/kapat`}
            onClick={() => put(m.enabledPath!, !isOn(m))}
            className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-nardo-900"
          >
            <span className={`h-2 w-2 rounded-full transition ${on ? "bg-orange-400 pro-led" : isOn(m) ? "bg-zinc-500" : "border border-zinc-500"}`} />
          </button>
        ) : (
          <span className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-nardo-900">
            <span className={`h-1.5 w-1.5 rounded-full ${off ? "bg-zinc-600" : "bg-zinc-400"}`} />
          </span>
        )}

        <button
          type="button"
          onClick={() => setSelected(id)}
          title={m.short}
          className={`min-w-0 flex-1 truncate text-left text-[12.5px] ${
            active ? "font-medium text-zinc-100" : isOn(m) ? "text-zinc-300" : "text-zinc-500"
          }`}
        >
          {m.title}
        </button>

        {movable ? (
          <>
            {badge && (
              <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-500 group-hover:hidden">
                {badge}
              </span>
            )}
            <span className="hidden shrink-0 items-center gap-0.5 group-hover:flex group-focus-within:flex">
              <GripVertical className="h-3 w-3 cursor-grab text-zinc-600" />
              <button aria-label="Yukarı taşı" onClick={() => move(id, -1)} className="text-zinc-500 hover:text-zinc-100">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button aria-label="Aşağı taşı" onClick={() => move(id, 1)} className="text-zinc-500 hover:text-zinc-100">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </span>
          </>
        ) : (
          badge && <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-500">{badge}</span>
        )}
        <span className="sr-only">{on ? "açık" : "kapalı"}</span>
      </div>
    );
  };

  const knobFor = (p: Param, disabled: boolean) => (
    <Knob
      key={p.path}
      label={p.label}
      value={get(p.path)}
      min={p.min}
      max={p.max}
      step={p.step}
      valueText={p.fmt(get(p.path))}
      def={getIn(DEFAULTS, p.path)}
      disabled={disabled}
      onChange={(v) => put(p.path, v)}
    />
  );

  const knobs = (m: ModuleDef) => (
    <div className="flex flex-wrap gap-x-2 gap-y-5">
      {m.params!.filter((p) => !p.path.startsWith("pro.")).map((p) => knobFor(p, m.enabledPath ? !isOn(m) : false))}
    </div>
  );

  const editor = () => {
    if (selected === "auto") {
      return (
        <AutoProfile
          enabled={props.autoOn}
          onToggle={props.onAutoToggle}
          rules={props.rules}
          onRules={props.onRules}
          presets={props.presets}
          currentExe={props.currentExe}
        />
      );
    }
    const m = MODULES[selected];
    const eqOn = config.eq.enabled && !off;
    const compOn = config.compressor.enabled && !off;
    return (
      <section className="space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 className="pro-title text-[22px] leading-tight text-zinc-100">{m.title}</h2>
            {selected !== "eq" && (
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-zinc-400">{CORE_DESC[selected] || m.desc}</p>
            )}
          </div>
          {m.enabledPath && (
            <label className="mt-2 flex shrink-0 cursor-pointer items-center gap-2 text-[12px] text-zinc-400">
              {isOn(m) ? "Açık" : "Kapalı"}
              <Toggle on={isOn(m)} label={`${m.title} aç/kapat`} onClick={() => put(m.enabledPath!, !isOn(m))} />
            </label>
          )}
        </header>

        {selected === "eq" && (
          <EqEditor
            bands={config.eq.bands}
            enabled={eqOn}
            onChange={(b) => put("eq.bands", b)}
            running={isRunning}
          />
        )}

        {selected === "gate" && (
          <div className="pro-inset space-y-2 px-4 py-3 text-[12px]">
            <div className="flex items-center gap-3">
              <Radio className="h-4 w-4 shrink-0 text-orange-400" />
              <span className="text-zinc-300">Ortamı dinle: sessiz ortamın seviyesini ölçer ve eşiği ayarlar.</span>
              <button
                onClick={() => props.onCalibrate(3)}
                disabled={props.cal.active}
                className="ml-auto rounded-full bg-orange-500 px-3.5 py-1 font-medium text-nardo-950 transition hover:bg-orange-400 disabled:opacity-50"
              >
                3 sn
              </button>
              <button
                onClick={() => props.onCalibrate(5)}
                disabled={props.cal.active}
                className="rounded-full bg-white/10 px-3.5 py-1 font-medium text-zinc-200 transition hover:bg-white/15 disabled:opacity-50"
              >
                5 sn
              </button>
            </div>
            {props.cal.active && (
              <div className="space-y-1 pt-0.5">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full bg-orange-400 transition-[width] duration-75" style={{ width: `${Math.min(100, props.cal.progress * 100)}%` }} />
                </div>
                <p className="text-[11px] text-orange-300">Ölçülüyor… lütfen sessiz kalın (%{Math.round(props.cal.progress * 100)})</p>
              </div>
            )}
            {!props.cal.active && props.cal.msg && (
              <p className="text-[11.5px] text-[rgb(var(--sage))]">{props.cal.msg}</p>
            )}
          </div>
        )}

        {selected === "comp" ? (
          <div className="pro-plate flex flex-wrap items-center gap-5 p-4">
            <TransferCurve
              threshold={config.compressor.thresholdDb}
              ratio={config.compressor.ratio}
              knee={6}
              makeup={config.compressor.makeupDb}
              enabled={compOn}
            />
            <div className="min-w-[300px] flex-1">{knobs(m)}</div>
          </div>
        ) : m.params ? (
          <div className="pro-plate p-4">{knobs(m)}</div>
        ) : null}

        {selected === "output" && (
          <div className="pro-inset divide-y divide-white/[0.05] text-[13px] text-zinc-200">
            <label className="flex cursor-pointer items-center justify-between px-4 py-3">
              Çıkışı sessize al
              <Toggle on={config.mute} label="Sessize al" onClick={() => put("mute", !config.mute)} />
            </label>
          </div>
        )}
      </section>
    );
  };

  const h = hist.current;
  const topIds = useMemo(() => FIXED_TOP, []);
  const ghost =
    "flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-400";

  return (
    <main className="min-h-0 flex-1 overflow-hidden p-3">
      <div className="pro-plate grid h-full min-h-0 grid-cols-[242px_minmax(0,1fr)_200px] divide-x divide-white/[0.06] overflow-hidden">
        {/* Sol: giriş, çıkış ve sürüklenebilir sinyal yolu */}
        <aside className="flex min-h-0 flex-col overflow-y-auto p-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-zinc-500" htmlFor="pro-in">Giriş</label>
              <button
                type="button"
                onClick={handleRefreshDevices}
                title="Ses cihazlarını yenile"
                aria-label="Ses cihazlarını yenile"
                className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.05] hover:text-zinc-200"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin text-orange-400" : ""}`} />
              </button>
            </div>
            <select id="pro-in" value={props.selectedInput} onChange={(e) => props.onInput(e.target.value)} className="pro-select w-full px-2.5 py-1.5 text-[12px]">
              {devices.inputs.map((d) => <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>)}
            </select>

            <div className="flex items-center justify-between pt-1">
              <label className="text-[11px] font-medium text-zinc-500" htmlFor="pro-out">Çıkış</label>
              {cableReady && (
                <span className="flex items-center gap-1 text-[10px] text-[rgb(var(--sage))]" title="Sanal mikrofon bağlı">
                  <span className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--sage))]" />
                  Sanal Mic
                </span>
              )}
            </div>
            <select id="pro-out" value={props.selectedOutput} onChange={(e) => props.onOutput(e.target.value)} className="pro-select w-full px-2.5 py-1.5 text-[12px]">
              {devices.outputs.map((d) => <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>)}
            </select>
          </div>

          <div className="mb-1.5 mt-4 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            <span>Sinyal yolu</span>
            <span className="text-[10px] normal-case tracking-normal text-zinc-600">Sürükle-sırala</span>
          </div>
          <div className="relative ml-1.5 space-y-0.5 pl-3">
            <span className="absolute bottom-3 left-[10px] top-3 w-px bg-white/[0.08]" />
            {topIds.map((id) => row(id, false))}
            {coreMovable.map((id) => row(id, true))}
            {FIXED_BOTTOM.map((id) => row(id, false))}
          </div>

          <div className="mt-auto pt-3">
            <button
              onClick={() => setSelected("auto")}
              className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                selected === "auto"
                  ? "border-orange-400/35 bg-white/[0.06]"
                  : "border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-medium text-zinc-200">Otomatik profil</span>
                <span className={`h-1.5 w-1.5 rounded-full ${props.autoOn ? "bg-[rgb(var(--sage))]" : "bg-zinc-600"}`} />
              </div>
              <span className="block text-[11px] text-zinc-500">
                {props.autoOn ? `Açık · ${props.rules.length} kural` : "Kapalı"}
              </span>
            </button>
          </div>
        </aside>

        {/* Orta: modül editörü */}
        <div className="flex min-h-0 flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] px-4 py-2">
            <button onClick={undo} disabled={h.past.length === 0 && h.base === config} title="Geri al (Ctrl+Z)" className={ghost}>
              <Undo2 className="h-3.5 w-3.5" />Geri al
            </button>
            <button onClick={redo} disabled={h.future.length === 0} title="Yinele (Ctrl+Y)" className={ghost}>
              <Redo2 className="h-3.5 w-3.5" />Yinele
            </button>
            <button
              onClick={switchSlot}
              title="İki ayar seti (A / B) arasında geçiş yapıp karşılaştırın"
              className="ml-auto flex items-center rounded-full border border-white/[0.06] bg-black/30 p-0.5 text-[11.5px]"
            >
              <span className={`rounded-full px-3 py-0.5 transition ${slot === "A" ? "bg-orange-500 font-semibold text-nardo-950" : "text-zinc-400"}`}>A</span>
              <span className={`rounded-full px-3 py-0.5 transition ${slot === "B" ? "bg-orange-500 font-semibold text-nardo-950" : "text-zinc-400"}`}>B</span>
            </button>
          </div>
          <div className="view-enter min-h-0 flex-1 overflow-y-auto px-5 py-4" key={selected}>
            {editor()}
          </div>
        </div>

        {/* Sağ: canlı ölçerler (yalnızca bu alt bileşen 20Hz güncellenir) */}
        <StudioMeterRail
          isRunning={isRunning}
          masterBypass={off}
          inputGainDb={config.inputGainDb}
          outputGainDb={config.outputGainDb}
          onGainChange={handleGainChange}
        />
      </div>
    </main>
  );
};
