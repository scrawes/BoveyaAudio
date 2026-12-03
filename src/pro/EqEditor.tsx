import React, { useMemo, useRef, useState } from "react";
import { EqBand } from "../types/dsp";
import { bandResponseDb } from "../lib/biquad";
import { accent } from "../lib/theme";
import { Knob } from "./Knob";
import { EQ_FLAT, EQ_PRESETS, EqPreset } from "./eqPresets";

interface Props {
  bands: EqBand[];
  enabled: boolean;
  onChange: (bands: EqBand[]) => void;
  /** Canlı frekans analizi (0..1, 64 bant) */
  spectrum?: number[];
  running: boolean;
}

const W = 1000, H = 300, MIN_F = 20, MAX_F = 20000, RANGE = 18, MAX_BANDS = 10;
const fx = (f: number) => ((Math.log10(Math.max(MIN_F, Math.min(MAX_F, f))) - Math.log10(MIN_F)) / (Math.log10(MAX_F) - Math.log10(MIN_F))) * W;
const xf = (x: number) => Math.pow(10, Math.log10(MIN_F) + (x / W) * (Math.log10(MAX_F) - Math.log10(MIN_F)));
const gy = (g: number) => H / 2 - (Math.max(-RANGE, Math.min(RANGE, g)) / RANGE) * (H / 2 - 14);
const yg = (y: number) => ((H / 2 - y) / (H / 2 - 14)) * RANGE;

const TYPES: { v: EqBand["type"]; l: string }[] = [
  { v: "peaking", l: "Çan" }, { v: "lowshelf", l: "Alçak raf" }, { v: "highshelf", l: "Yüksek raf" },
  { v: "notch", l: "Notch" }, { v: "highpass", l: "High-pass" }, { v: "lowpass", l: "Low-pass" },
];
const hasGain = (t: EqBand["type"]) => t === "peaking" || t === "lowshelf" || t === "highshelf";
const fmtF = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${Math.round(f)} Hz`);
const fmtG = (g: number) => `${g > 0 ? "+" : ""}${g.toFixed(1)} dB`;
const sum = (bands: Omit<EqBand, "id">[], f: number) => bands.reduce((s, b) => s + (b.enabled === false ? 0 : bandResponseDb(b as EqBand, f)), 0);

const mkBands = (p: EqPreset, amount: number): EqBand[] =>
  p.bands.map((b, i) => ({ ...b, id: `${p.id}${i}`, gainDb: hasGain(b.type) ? +(b.gainDb * amount).toFixed(2) : b.gainDb }));

const Spark: React.FC<{ preset: EqPreset }> = ({ preset }) => {
  const pts = useMemo(() => {
    const a: string[] = [];
    for (let i = 0; i <= 40; i++) a.push(`${(i / 40) * 100},${12 - Math.max(-12, Math.min(12, sum(preset.bands, xf((i / 40) * W)))) * 0.85}`);
    return a.join(" ");
  }, [preset]);
  return (
    <svg viewBox="0 0 100 24" className="h-6 w-full" preserveAspectRatio="none" aria-hidden>
      <line x1="0" x2="100" y1="12" y2="12" stroke="rgb(255 255 255 / 0.10)" />
      <polyline points={pts} fill="none" stroke="rgb(var(--ac-400))" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
};

export const EqEditor: React.FC<Props> = ({ bands, enabled, onChange, spectrum, running }) => {
  const [sel, setSel] = useState(0);
  const [showSpec, setShowSpec] = useState(true);
  const [hover, setHover] = useState(false);
  const [amount, setAmount] = useState(1);
  const [applied, setApplied] = useState<EqPreset | null>(null);
  const produced = useRef<EqBand[] | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const drag = useRef<number | null>(null);
  const idx = Math.min(sel, bands.length - 1);
  const band = bands[idx];
  const presetActive = applied && produced.current === bands;

  const update = (i: number, p: Partial<EqBand>) => onChange(bands.map((b, k) => (k === i ? { ...b, ...p } : b)));

  const pos = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const onMove = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const { x, y } = pos(e);
    const b = bands[drag.current];
    const p: Partial<EqBand> = { freq: Math.round(xf(Math.max(0, Math.min(W, x)))) };
    if (hasGain(b.type)) p.gainDb = Math.round(yg(y) * 2) / 2;
    update(drag.current, p);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!band) return;
    update(idx, { q: Math.max(0.2, Math.min(18, +(band.q * (e.deltaY < 0 ? 1.1 : 0.91)).toFixed(2))) });
  };

  const addAt = (e: React.MouseEvent) => {
    if (bands.length >= MAX_BANDS) return;
    const { x, y } = pos(e);
    const nb: EqBand = { id: `b${Date.now()}`, label: "Yeni", freq: Math.round(xf(x)), gainDb: Math.round(yg(y) * 2) / 2, q: 1, type: "peaking", enabled: true };
    onChange([...bands, nb]);
    setSel(bands.length);
  };

  const remove = (i: number) => {
    if (bands.length <= 1) return;
    onChange(bands.filter((_, k) => k !== i));
    setSel(0);
  };

  const total: string[] = [];
  for (let i = 0; i <= 200; i++) {
    const f = xf((i / 200) * W);
    total.push(`${(i / 200) * W},${gy(bands.reduce((s, b) => s + (b.enabled === false ? 0 : bandResponseDb(b, f)), 0))}`);
  }

  const specPath = useMemo(() => {
    if (!spectrum || spectrum.length < 2) return "";
    const n = spectrum.length;
    const top = (v: number) => H - 4 - v * (H * 0.78);
    let d = `M0 ${H}`;
    spectrum.forEach((v, i) => { d += ` L${((i + 0.5) / n) * W} ${top(v)}`; });
    return d + ` L${W} ${H}Z`;
  }, [spectrum]);

  const grid = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
  const groups = ["Konuşma", "Düzeltme", "Karakter"] as const;
  const ac = accent();

  const apply = (p: EqPreset, amt = 1) => {
    const nb = mkBands(p, amt);
    produced.current = nb;
    setApplied(p);
    setSel(0);
    onChange(nb);
  };

  return (
    <div className="space-y-5">
      <div className="pro-inset relative p-1.5">
        <div className="pointer-events-none absolute right-4 top-3 z-10 text-[12px] tabular-nums text-zinc-300">
          {band && <span><span className="text-zinc-500">Band {idx + 1}</span>  {fmtF(band.freq)}{hasGain(band.type) && `  ${fmtG(band.gainDb)}`}  <span className="text-zinc-500">Q</span> {band.q.toFixed(2)}</span>}
        </div>
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)} onPointerLeave={() => { drag.current = null; setHover(false); }} onPointerEnter={() => setHover(true)}
          onWheel={onWheel} onDoubleClick={addAt}>
          <defs>
            <linearGradient id="eq-spec" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="rgb(147 171 155)" stopOpacity="0.38" /><stop offset="1" stopColor="rgb(147 171 155)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[-12, -6, 0, 6, 12].map((g) => (
            <g key={g}>
              <line x1="0" x2={W} y1={gy(g)} y2={gy(g)} stroke={g === 0 ? "rgb(255 255 255 / 0.18)" : "rgb(255 255 255 / 0.05)"} strokeWidth={g === 0 ? 1.2 : 0.8} />
              <text x="6" y={gy(g) - 4} fontSize="11" fill="rgb(120 117 111)">{g > 0 ? `+${g}` : g}</text>
            </g>
          ))}
          {grid.map((f) => (
            <g key={f}>
              <line x1={fx(f)} x2={fx(f)} y1="0" y2={H} stroke="rgb(255 255 255 / 0.05)" strokeWidth="0.8" />
              <text x={fx(f) + 4} y={H - 6} fontSize="11" fill="rgb(120 117 111)">{f >= 1000 ? `${f / 1000}k` : f}</text>
            </g>
          ))}
          {showSpec && running && specPath && <path d={specPath} fill="url(#eq-spec)" stroke="rgb(147 171 155 / 0.55)" strokeWidth="1" />}
          <polyline points={`0,${gy(0)} ${total.join(" ")} ${W},${gy(0)}`} fill={enabled ? accent(0.10) : "rgba(161,161,170,0.05)"} stroke="none" />
          <polyline points={total.join(" ")} fill="none" stroke={enabled ? ac : "rgb(120 117 111)"} strokeWidth="2.4" strokeLinejoin="round" />
          {bands.map((b, i) => {
            const cx = fx(b.freq), cy = hasGain(b.type) ? gy(b.gainDb) : gy(0);
            return (
              <g key={b.id} style={{ cursor: "grab" }} opacity={b.enabled === false ? 0.4 : 1}
                onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = i; setSel(i); }}
                onDoubleClick={(e) => { e.stopPropagation(); update(i, { gainDb: 0 }); }}
                onContextMenu={(e) => { e.preventDefault(); remove(i); }}>
                <circle cx={cx} cy={cy} r="18" fill="transparent" />
                <circle cx={cx} cy={cy} r={i === idx ? 11 : 8} fill={i === idx ? ac : "#1c1d20"} stroke={ac} strokeWidth="2" />
                <text x={cx} y={cy + 4} fontSize="11" fontWeight="600" textAnchor="middle" fill={i === idx ? "#1b1a17" : ac} pointerEvents="none">{i + 1}</text>
              </g>
            );
          })}
        </svg>
        <div className="flex items-center justify-between px-3 pb-1.5 pt-0.5 text-[11px] text-zinc-500">
          <span className={hover ? "text-zinc-400" : ""}>Boş yere çift tıkla: band ekle · Noktaya çift tıkla: kazancı sıfırla · Sağ tık: sil · Tekerlek: Q</span>
          <label className="flex shrink-0 items-center gap-1.5"><input type="checkbox" checked={showSpec} onChange={(e) => setShowSpec(e.target.checked)} />Canlı analiz</label>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {band && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {bands.map((b, i) => (
                <button key={b.id} onClick={() => setSel(i)}
                  className={`h-7 w-7 rounded-full text-[12px] transition ${i === idx ? "bg-orange-500 font-medium text-nardo-950" : "bg-white/[0.06] text-zinc-300 hover:bg-white/10"} ${b.enabled === false ? "opacity-50" : ""}`}>{i + 1}</button>
              ))}
              <button onClick={() => { if (bands.length < MAX_BANDS) { onChange([...bands, { id: `b${Date.now()}`, label: "Yeni", freq: 1000, gainDb: 0, q: 1, type: "peaking", enabled: true }]); setSel(bands.length); } }}
                disabled={bands.length >= MAX_BANDS} title="Band ekle" aria-label="Band ekle"
                className="h-7 w-7 rounded-full bg-white/[0.06] text-sm text-zinc-300 hover:bg-white/10 disabled:opacity-30">+</button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select value={band.type} onChange={(e) => update(idx, { type: e.target.value as EqBand["type"] })}
                className="rounded-md border border-white/[0.07] bg-black/25 px-2 py-1 text-[12px] text-zinc-200 outline-none">
                {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-[12px] text-zinc-300">
                <input type="checkbox" checked={band.enabled !== false} onChange={(e) => update(idx, { enabled: e.target.checked })} /> Etkin
              </label>
              <button onClick={() => remove(idx)} disabled={bands.length <= 1} className="ml-auto text-[12px] text-zinc-500 hover:text-[rgb(var(--clip))] disabled:opacity-30">Bandı sil</button>
            </div>
            <div className="pro-plate flex justify-around p-4">
              <Knob size={56} label="Frekans" min={0} max={1000} step={1} value={fx(band.freq)} def={fx(1000)}
                valueText={fmtF(band.freq)} onChange={(v) => update(idx, { freq: Math.round(xf(v)) })} />
              <Knob size={56} label="Kazanç" min={-18} max={18} step={0.1} value={band.gainDb} def={0} disabled={!hasGain(band.type)}
                valueText={fmtG(band.gainDb)} onChange={(v) => update(idx, { gainDb: v })} />
              <Knob size={56} label="Q" min={0.2} max={18} step={0.05} value={band.q} def={1} valueText={band.q.toFixed(2)} onChange={(v) => update(idx, { q: v })} />
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-zinc-200">Hazır ayarlar</span>
            <button onClick={() => apply(EQ_FLAT)} className="text-[12px] text-zinc-500 hover:text-zinc-100">Sıfırla</button>
          </div>
          {presetActive && (
            <div className="pro-inset flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[12px] text-zinc-300">{applied!.name}</span>
              <span className="text-[11px] text-zinc-500">Etki</span>
              <input type="range" min={0} max={1.5} step={0.05} value={amount} className="boveya-slider w-28"
                onChange={(e) => { const a = parseFloat(e.target.value); setAmount(a); apply(applied!, a); }} />
              <span className="w-9 text-right text-[12px] tabular-nums text-zinc-200">%{Math.round(amount * 100)}</span>
            </div>
          )}
          <div className="max-h-[330px] space-y-3 overflow-y-auto pr-1">
            {groups.map((g) => (
              <div key={g}>
                <div className="mb-1.5 text-[11px] text-zinc-500">{g}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {EQ_PRESETS.filter((p) => p.group === g).map((p) => (
                    <button key={p.id} onClick={() => { setAmount(1); apply(p, 1); }} title={p.desc}
                      className={`rounded-lg px-2.5 pb-1.5 pt-2 text-left transition ${presetActive && applied?.id === p.id ? "bg-white/[0.09] ring-1 ring-orange-400/50" : "bg-white/[0.035] hover:bg-white/[0.07]"}`}>
                      <div className="truncate text-[12px] text-zinc-200">{p.name}</div>
                      <Spark preset={p} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
