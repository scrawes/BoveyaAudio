import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronUp, ChevronDown, Undo2, Redo2, Radio } from "lucide-react";
import { AutoRule, DeviceListResponse, DspConfig, DspPreset, TelemetryData } from "../types/dsp";
import { DEFAULT_PRESETS, withPro } from "../presets/defaultPresets";
import { VisualizerCanvas } from "../components/VisualizerCanvas";
import { AutoProfile } from "../components/AutoProfile";
import { prettyDevice } from "../lib/deviceName";
import { getIn, setIn } from "../lib/path";
import { EqEditor } from "./EqEditor";
import { Knob } from "./Knob";
import { LedMeter } from "./LedMeter";
import { TransferCurve } from "./TransferCurve";
import { FIXED_BOTTOM, FIXED_TOP, fullOrder, MODULES, ModuleDef, Param } from "./schema";

const LITE_DESC: Record<string, string> = {
  gate: "Ses eşiğin altına inince çıkışı kısar. Konuşmadığınızda klavye ve fan sesini duyurmaz.",
  comp: "Yüksek ve alçak sesler arasındaki farkı daraltır; ses seviyesi dengeli kalır.",
  limiter: "Çıkışın belirlenen tavanı aşmasını engeller; ani yükselmelerde sesi korur.",
};
const LITE_IDS = ["noise", "hpf", "gate", "eq", "deesser", "comp", "limiter", "output"];

interface Props {
  /** Standart sürüm: yalnızca temel modüller, sıralama ve A/B yok */
  lite?: boolean;
  config: DspConfig;
  setConfig: React.Dispatch<React.SetStateAction<DspConfig>>;
  telemetry: TelemetryData;
  isRunning: boolean;
  devices: DeviceListResponse;
  selectedInput: string;
  selectedOutput: string;
  onInput: (v: string) => void;
  onOutput: (v: string) => void;
  cal: { active: boolean; progress: number; msg: string };
  onCalibrate: (s: 3 | 5) => void;
  autoOn: boolean;
  onAutoToggle: () => void;
  rules: AutoRule[];
  onRules: (r: AutoRule[]) => void;
  presets: DspPreset[];
  currentExe: string;
}

const WARMTH_MODES: { v: string; l: string; d: string }[] = [
  { v: "soft", l: "Yumuşak", d: "Temiz ve hafif doyum" },
  { v: "tube", l: "Lamba", d: "Çift harmonikli sıcak karakter" },
  { v: "tape", l: "Teyp", d: "Doyum ve yumuşak üst frekans" },
  { v: "hard", l: "Sert", d: "Belirgin, agresif kırpma" },
];

const Toggle: React.FC<{ on: boolean; onClick: () => void; label: string }> = ({ on, onClick, label }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick}
    className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full transition-colors ${on ? "bg-orange-500" : "bg-white/10"}`}>
    <span className={`absolute top-[3px] h-3 w-3 rounded-full transition-all ${on ? "left-[17px] bg-nardo-950" : "left-[3px] bg-zinc-400"}`} />
  </button>
);

const DEFAULTS = withPro(DEFAULT_PRESETS[0].config);

export const ProStudio: React.FC<Props> = (props) => {
  const { config, setConfig, telemetry, isRunning, devices } = props;
  const lite = !!props.lite;
  const off = config.masterBypass;
  const [selected, setSelected] = useState("eq");
  const [dragId, setDragId] = useState<string | null>(null);
  const order = fullOrder(config.pro.order);

  const get = (path: string) => getIn(config, path);
  const put = (path: string, v: unknown) => setConfig((c) => setIn(c, path, v));
  const isOn = (m: ModuleDef) => (m.enabledPath ? !!get(m.enabledPath) : true);

  // ── Geri al / yinele ──
  const hist = useRef({ past: [] as DspConfig[], future: [] as DspConfig[], base: config, timer: 0, skip: false });
  const [, bump] = useState(0);
  useEffect(() => {
    const h = hist.current;
    if (h.skip) { h.skip = false; h.base = config; return; }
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
  }, [config]);
  const flush = () => {
    const h = hist.current;
    window.clearTimeout(h.timer);
    if (h.base !== config) { h.past.push(h.base); h.base = config; }
  };
  const undo = () => {
    flush();
    const h = hist.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(config);
    h.skip = true;
    setConfig(prev);
    bump((n) => n + 1);
  };
  const redo = () => {
    const h = hist.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(config);
    h.skip = true;
    setConfig(next);
    bump((n) => n + 1);
  };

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

  const move = (id: string, dir: -1 | 1) => {
    const stage = MODULES[id].stage!;
    const o = [...order];
    const i = o.indexOf(stage);
    const j = i + dir;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    put("pro.order", o);
  };
  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const o = order.filter((s) => s !== MODULES[dragId].stage);
    o.splice(o.indexOf(MODULES[targetId].stage!), 0, MODULES[dragId].stage!);
    put("pro.order", o);
    setDragId(null);
  };

  const idOfStage = (stage: string) => stage;
  const movableIds = order.map(idOfStage);


  const row = (id: string, movable: boolean) => {
    const m = MODULES[id];
    const on = isOn(m) && !off;
    const active = selected === id;
    return (
      <div key={id}
        draggable={movable}
        onDragStart={() => setDragId(id)}
        onDragOver={(e) => movable && e.preventDefault()}
        onDrop={() => movable && dropOn(id)}
        onDragEnd={() => setDragId(null)}
        className={`group relative flex items-center gap-2 rounded-md py-[3px] pl-1 pr-1.5 transition ${active ? "bg-white/[0.05]" : "hover:bg-white/[0.025]"} ${dragId === id ? "opacity-40" : ""}`}>
        {active && <span className="absolute -left-2.5 top-1.5 bottom-1.5 w-[2px] rounded-full bg-orange-400" />}
        {m.enabledPath ? (
          <button type="button" role="switch" aria-checked={isOn(m)} aria-label={`${m.title} aç/kapat`} onClick={() => put(m.enabledPath!, !isOn(m))}
            className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-nardo-900">
            <span className={`h-2 w-2 rounded-full transition ${on ? "bg-orange-400 pro-led" : isOn(m) ? "bg-zinc-500" : "border border-zinc-500"}`} />
          </button>
        ) : (
          <span className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-nardo-900"><span className={`h-1.5 w-1.5 rounded-full ${off ? "bg-zinc-600" : "bg-zinc-400"}`} /></span>
        )}
        <button type="button" onClick={() => setSelected(id)} title={m.short}
          className={`min-w-0 flex-1 truncate text-left text-[12.5px] ${active ? "font-medium text-zinc-100" : isOn(m) ? "text-zinc-300" : "text-zinc-500"}`}>
          {m.title}
        </button>
        {movable && (
          <span className={`flex shrink-0 items-center ${dragId ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
            <button aria-label="Yukarı taşı" onClick={() => move(id, -1)} className="text-zinc-500 hover:text-zinc-100"><ChevronUp className="h-3.5 w-3.5" /></button>
            <button aria-label="Aşağı taşı" onClick={() => move(id, 1)} className="text-zinc-500 hover:text-zinc-100"><ChevronDown className="h-3.5 w-3.5" /></button>
          </span>
        )}
        <span className="sr-only">{on ? "açık" : "kapalı"}</span>
      </div>
    );
  };

  const knobFor = (p: Param, disabled: boolean) => (
    <Knob key={p.path} label={p.label} value={get(p.path)} min={p.min} max={p.max} step={p.step} valueText={p.fmt(get(p.path))}
      def={getIn(DEFAULTS, p.path)} disabled={disabled} onChange={(v) => put(p.path, v)} />
  );

  const knobs = (m: ModuleDef) => (
    <div className="flex flex-wrap gap-x-2 gap-y-5">{m.params!.filter((p) => !lite || !p.path.startsWith("pro.")).map((p) => knobFor(p, m.enabledPath ? !isOn(m) : false))}</div>
  );

  const bandBox = (k: "low" | "mid" | "high", title: string, range: string) => {
    const base = `pro.multiband.${k}`;
    const dis = !get("pro.multiband.enabled");
    const mk = (label: string, path: string, min: number, max: number, step: number, fmt: (v: number) => string) =>
      <Knob size={50} label={label} value={get(path)} min={min} max={max} step={step} valueText={fmt(get(path))} def={getIn(DEFAULTS, path)} disabled={dis} onChange={(v) => put(path, v)} />;
    return (
      <div key={k} className="min-w-0 flex-1 px-4 first:pl-0 last:pr-0">
        <div className="mb-3 flex items-baseline justify-between"><span className="text-[13px] font-medium text-zinc-100">{title}</span><span className="text-[11px] text-zinc-500">{range}</span></div>
        <div className="flex gap-x-0 gap-y-4">
          {mk("Eşik", base + ".thresholdDb", -60, 0, 1, (v) => `${v} dB`)}
          {mk("Oran", base + ".ratio", 1, 10, 0.1, (v) => `${v.toFixed(1)}:1`)}
          {mk("Kazanç", base + ".gainDb", -12, 12, 0.5, (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`)}
        </div>
      </div>
    );
  };

  const editor = () => {
    if (selected === "auto") {
      return <AutoProfile enabled={props.autoOn} onToggle={props.onAutoToggle} rules={props.rules} onRules={props.onRules} presets={props.presets} currentExe={props.currentExe} />;
    }
    const m = MODULES[selected];
    const idx = ["noise", "hpf", ...order, "limiter", "output"].indexOf(selected);
    return (
      <section className="space-y-4">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 className="pro-title text-[22px] leading-tight text-zinc-100">{m.title}</h2>
            {selected !== "eq" && <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-zinc-400">{(lite && LITE_DESC[selected]) || m.desc}</p>}
          </div>
          {m.enabledPath && (
            <label className="mt-2 flex shrink-0 items-center gap-2 text-[12px] text-zinc-400">
              {isOn(m) ? "Açık" : "Kapalı"}
              <Toggle on={isOn(m)} label={`${m.title} aç/kapat`} onClick={() => put(m.enabledPath!, !isOn(m))} />
            </label>
          )}
        </header>

        {selected === "eq" && <EqEditor bands={config.eq.bands} enabled={config.eq.enabled && !off} onChange={(b) => put("eq.bands", b)} spectrum={telemetry.eqSpectrum} running={isRunning} />}

        {selected === "gate" && (
          <div className="pro-inset flex items-center gap-3 px-4 py-3 text-[12px]">
            <Radio className="h-4 w-4 shrink-0 text-orange-400" />
            <span className="text-zinc-300">Ortamı dinle: sessiz ortamın seviyesini ölçer ve eşiği ayarlar.</span>
            <button onClick={() => props.onCalibrate(3)} disabled={props.cal.active} className="ml-auto rounded-full bg-orange-500 px-3.5 py-1 font-medium text-white disabled:opacity-50">3 sn</button>
            <button onClick={() => props.onCalibrate(5)} disabled={props.cal.active} className="rounded-full bg-white/10 px-3.5 py-1 font-medium text-zinc-200 disabled:opacity-50">5 sn</button>
          </div>
        )}
        {selected === "gate" && (props.cal.active || props.cal.msg) && (
          <p className="-mt-3 text-[12px] text-zinc-400">{props.cal.active ? `Ölçülüyor… %${Math.round(props.cal.progress * 100)}` : props.cal.msg}</p>
        )}

        {selected === "comp" ? (
          <div className="pro-plate flex flex-wrap items-center gap-5 p-4">
            <TransferCurve threshold={config.compressor.thresholdDb} ratio={config.compressor.ratio} knee={lite ? 6 : config.pro.comp.kneeDb}
              makeup={config.compressor.makeupDb} inputDb={telemetry.inputPeakDb} enabled={config.compressor.enabled && !off} />
            <div className="min-w-[300px] flex-1">{knobs(m)}</div>
          </div>
        ) : selected === "multiband" ? (
          <div className="pro-plate space-y-4 p-4">
            {knobs(m)}
            <div className="flex divide-x divide-white/[0.06] border-t border-white/[0.06] pt-6">
              {bandBox("low", "Alt bant", `< ${get("pro.multiband.lowHz")} Hz`)}
              {bandBox("mid", "Orta bant", `${get("pro.multiband.lowHz")} Hz – ${(get("pro.multiband.highHz") / 1000).toFixed(1)} kHz`)}
              {bandBox("high", "Üst bant", `> ${(get("pro.multiband.highHz") / 1000).toFixed(1)} kHz`)}
            </div>
          </div>
        ) : m.params ? (
          <div className="pro-plate p-4">{knobs(m)}</div>
        ) : null}

        {selected === "warmth" && (
          <div className="inline-flex rounded-full bg-black/25 p-1 ring-1 ring-white/5">
            {WARMTH_MODES.map((w) => (
              <button key={w.v} onClick={() => put("pro.warmth.mode", w.v)} disabled={!get("pro.warmth.enabled")} title={w.d}
                className={`rounded-full px-4 py-1.5 text-[12px] transition disabled:opacity-40 ${get("pro.warmth.mode") === w.v ? "bg-orange-500 font-medium text-nardo-950" : "text-zinc-400 hover:text-zinc-100"}`}>
                {w.l}
              </button>
            ))}
          </div>
        )}
        {selected === "output" && (
          <div className="pro-inset divide-y divide-white/[0.05] text-[13px] text-zinc-200">
            {!lite && <label className="flex items-center justify-between px-4 py-3">Faz çevir (polarite)<Toggle on={config.pro.out.invert} label="Faz çevir" onClick={() => put("pro.out.invert", !config.pro.out.invert)} /></label>}
            <label className="flex items-center justify-between px-4 py-3">Çıkışı sessize al<Toggle on={config.mute} label="Sessize al" onClick={() => put("mute", !config.mute)} /></label>
          </div>
        )}
        <span className="sr-only">{idx}</span>
      </section>
    );
  };

  const gr = telemetry.bandGrDb ?? [0, 0, 0];
  const h = hist.current;
  const topIds = useMemo(() => FIXED_TOP, []);
  const sel = "w-full rounded-md border border-white/[0.07] bg-black/25 px-2 py-1.5 text-[12px] text-zinc-200 outline-none focus:border-orange-500/60";
  const ghost = "flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] text-zinc-400 transition hover:text-zinc-100 disabled:opacity-30 disabled:hover:text-zinc-400";
  const bigKnob = (label: string, path: string, min: number, max: number) => (
    <Knob size={60} label={label} value={get(path)} min={min} max={max} step={0.5}
      valueText={`${get(path) > 0 ? "+" : ""}${get(path).toFixed(1)} dB`} def={getIn(DEFAULTS, path)} onChange={(v) => put(path, v)} />
  );

  return (
    <main className="min-h-0 flex-1 overflow-hidden p-3">
      <div className="pro-plate grid h-full min-h-0 grid-cols-[232px_minmax(0,1fr)_196px] divide-x divide-white/[0.06] overflow-hidden">
        {/* Sol: giriş ve sinyal yolu */}
        <aside className="flex min-h-0 flex-col overflow-y-auto p-3">
          <div className="space-y-1.5">
            <label className="text-[11px] text-zinc-500" htmlFor="pro-in">Giriş</label>
            <select id="pro-in" value={props.selectedInput} onChange={(e) => props.onInput(e.target.value)} className={sel}>
              {devices.inputs.map((d) => <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>)}
            </select>
            <label className="block pt-1 text-[11px] text-zinc-500" htmlFor="pro-out">Çıkış</label>
            <select id="pro-out" value={props.selectedOutput} onChange={(e) => props.onOutput(e.target.value)} className={sel}>
              {devices.outputs.map((d) => <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>)}
            </select>
          </div>
          <div className="mb-1.5 mt-5 text-[12px] text-zinc-500">Sinyal yolu</div>
          <div className="relative ml-1.5 space-y-px pl-3">
            <span className="absolute bottom-3 left-[9px] top-3 w-px bg-white/10" />
            {topIds.map((id) => row(id, false))}
            {movableIds.filter((id) => !lite || LITE_IDS.includes(id)).map((id) => row(id, !lite))}
            {FIXED_BOTTOM.map((id) => row(id, false))}
          </div>
          <div className="mt-auto pt-4">
            <button onClick={() => setSelected("auto")}
              className={`w-full rounded-lg px-3 py-2 text-left transition ${selected === "auto" ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"}`}>
              <span className="block text-[13px] font-medium text-zinc-200">Otomatik profil</span>
              <span className="block text-[11px] text-zinc-500">{props.autoOn ? `Açık, ${props.rules.length} kural` : "Kapalı"}</span>
            </button>
          </div>
        </aside>

        {/* Orta: modül editörü */}
        <div className="flex min-h-0 flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] px-4 py-2">
            <button onClick={undo} disabled={h.past.length === 0 && h.base === config} title="Geri al" className={ghost}><Undo2 className="h-3.5 w-3.5" />Geri al</button>
            <button onClick={redo} disabled={h.future.length === 0} title="Yinele" className={ghost}><Redo2 className="h-3.5 w-3.5" />Yinele</button>
            {!lite && <button onClick={switchSlot} title="İki ayar seti arasında geçiş yapıp karşılaştırın"
              className="ml-auto flex items-center rounded-full bg-black/25 p-0.5 ring-1 ring-white/5 text-[12px]">
              <span className={`rounded-full px-3 py-0.5 ${slot === "A" ? "bg-orange-500 font-medium text-nardo-950" : "text-zinc-400"}`}>A</span>
              <span className={`rounded-full px-3 py-0.5 ${slot === "B" ? "bg-orange-500 font-medium text-nardo-950" : "text-zinc-400"}`}>B</span>
            </button>}
          </div>
          <div className="view-enter min-h-0 flex-1 overflow-y-auto px-5 py-4" key={selected}>{editor()}</div>
        </div>

        {/* Sağ: ölçerler */}
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
          <div className="pro-inset flex justify-around px-2 py-3">
            <LedMeter label="Giriş" db={telemetry.inputPeakDb} />
            <LedMeter label="GR" db={telemetry.gainReductionDb} reduction />
            <LedMeter label="Çıkış" db={telemetry.outputPeakDb} />
          </div>
          {!lite && config.pro.multiband.enabled && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-zinc-500">Çok bantlı azaltma</div>
              {["Alt", "Orta", "Üst"].map((n, i) => (
                <div key={n} className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="w-8">{n}</span>
                  <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-orange-400" style={{ width: `${Math.min(100, ((gr[i] ?? 0) / 18) * 100)}%` }} /></div>
                  <span className="w-8 text-right tabular-nums">{(gr[i] ?? 0).toFixed(1)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="pro-inset h-24 shrink-0 overflow-hidden">
            <VisualizerCanvas spectrum={telemetry.spectrum} isRunning={isRunning} masterBypass={off} />
          </div>
          <dl className="space-y-1 text-[12px]">
            <div className="flex justify-between"><dt className="text-zinc-500">Gecikme</dt><dd className="text-zinc-200">{telemetry.latencyMs.toFixed(1)} ms</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-500">İşlemci</dt><dd className="text-zinc-200">%{telemetry.cpuLoadPercent.toFixed(1)}</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-500">Gate</dt><dd className={telemetry.gateOpen ? "text-[rgb(var(--sage))]" : "text-zinc-500"}>{telemetry.gateOpen ? "açık" : "kapalı"}</dd></div>
          </dl>
          <div className="mt-auto flex justify-between border-t border-white/[0.06] pt-4">
            {bigKnob("Pre-Amp", "inputGainDb", -18, 24)}
            {bigKnob("Master", "outputGainDb", -18, 18)}
          </div>
        </aside>
      </div>
    </main>
  );
};
