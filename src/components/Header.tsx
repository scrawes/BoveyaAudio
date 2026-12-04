import React from "react";
import { Power, Save, RotateCcw, Cpu, Mic, MicOff, Minus, Square, Copy, X, SlidersHorizontal, Music2, Loader2 } from "lucide-react";
import { OverlayMenu } from "./OverlayMenu";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { DspPreset, OverlayCorner, OverlayStyle } from "../types/dsp";

export type View = "studio" | "soundpad";

interface HeaderProps {
  view: View;
  onView: (v: View) => void;
  isRunning: boolean;
  starting?: boolean;
  masterBypass: boolean;
  presets: DspPreset[];
  activePresetId: string;
  latencyMs: number;
  cpuLoadPercent: number;
  muted: boolean;
  onToggleMute: () => void;
  overlayOn: boolean;
  overlayStyle: OverlayStyle;
  overlayCorner: OverlayCorner;
  autoStart: boolean;
  overlayCpu: boolean;
  onOverlayCpu: (v: boolean) => void;
  onOverlayOn: (v: boolean) => void;
  onOverlayStyle: (v: OverlayStyle) => void;
  onOverlayCorner: (v: OverlayCorner) => void;
  onAutoStart: (v: boolean) => void;
  onToggleEngine: () => void;
  onToggleBypass: () => void;
  onSelectPreset: (preset: DspPreset) => void;
  onSaveCustomPreset: () => void;
  onReset: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  view,
  onView,
  isRunning,
  starting,
  masterBypass,
  presets,
  activePresetId,
  latencyMs,
  cpuLoadPercent,
  muted,
  onToggleMute,
  overlayOn,
  overlayStyle,
  overlayCorner,
  autoStart,
  overlayCpu,
  onOverlayCpu,
  onOverlayOn,
  onOverlayStyle,
  onOverlayCorner,
  onAutoStart,
  onToggleEngine,
  onToggleBypass,
  onSelectPreset,
  onSaveCustomPreset,
  onReset,
}) => {
  const [maxed, setMaxed] = React.useState(false);
  const tauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  const win = () => getCurrentWindow();
  React.useEffect(() => {
    if (!tauri) return;
    const w = win();
    const sync = () => w.isMaximized().then(setMaxed).catch(() => {});
    sync();
    let un: (() => void) | undefined;
    w.onResized(sync).then((u) => (un = u)).catch(() => {});
    return () => un?.();
  }, [tauri]);
  return (
    <header data-tauri-drag-region className="relative z-30 flex h-12 shrink-0 select-none items-center gap-2 border-b border-white/[0.06] bg-nardo-900/80 pl-4 backdrop-blur-md">
      {isRunning && <span key="sweep" aria-hidden className="engine-sweep pointer-events-none absolute inset-x-0 bottom-[-1px] h-px bg-gradient-to-r from-transparent via-orange-400 to-transparent" />}
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img data-tauri-drag-region src="/logo.svg" alt="" className="h-6 w-6 rounded-md" draggable={false} />
        <span data-tauri-drag-region className="text-[15px] tracking-tight text-zinc-100">
          <strong className="font-semibold">Boveya</strong>
          <span className="ml-1 font-light text-zinc-400">Audio</span>
        </span>
      </div>

      <nav className="ml-4 flex items-center rounded-full bg-black/25 p-0.5 ring-1 ring-white/5" aria-label="Görünüm">
        {([["studio", "Stüdyo", SlidersHorizontal], ["soundpad", "Soundpad", Music2]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => onView(id)} aria-pressed={view === id}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12.5px] transition ${view === id ? "bg-orange-500 font-medium text-nardo-950" : "text-zinc-400 hover:text-zinc-100"}`}>
            <Icon className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </nav>

      <div data-tauri-drag-region className="h-full min-w-4 flex-1" />

      <div className="hidden items-center gap-3 text-[12px] text-zinc-500 min-[1180px]:flex">
        <span className="flex items-center gap-1.5 whitespace-nowrap"><Cpu className="h-3.5 w-3.5 text-orange-400" />DSP <strong className="font-medium text-zinc-200">{cpuLoadPercent.toFixed(1)}%</strong></span>
        <span className="whitespace-nowrap">Gecikme <strong className="font-medium text-zinc-200">{latencyMs.toFixed(1)} ms</strong></span>
      </div>

      <select
        value={activePresetId}
        onChange={(e) => {
          const found = presets.find((p) => p.id === e.target.value);
          if (found) onSelectPreset(found);
        }}
        className="w-40 shrink rounded-lg border border-white/[0.07] bg-black/25 px-2 py-1.5 text-[12px] text-zinc-100 outline-none transition hover:border-white/15 focus:border-orange-500/60"
      >
        {presets.map((preset) => (
          <option key={preset.id} value={preset.id}>[{preset.tag}] {preset.name}</option>
        ))}
      </select>

      <div className="flex items-center gap-0.5">
        <button onClick={onSaveCustomPreset} title="Mevcut ayarı profil olarak kaydet" aria-label="Profil kaydet"
          className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"><Save className="h-4 w-4" /></button>
        <button onClick={onReset} title="Varsayılana sıfırla" aria-label="Sıfırla"
          className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"><RotateCcw className="h-4 w-4" /></button>
        <button onClick={onToggleMute} title="Mikrofonu sustur / aç" aria-label="Sustur" aria-pressed={muted}
          className={`rounded-lg p-2 transition ${muted ? "bg-red-500/20 text-red-300" : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"}`}>
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <OverlayMenu
          on={overlayOn} style={overlayStyle} corner={overlayCorner} autoStart={autoStart} cpu={overlayCpu}
          onCpu={onOverlayCpu} onOn={onOverlayOn} onStyle={onOverlayStyle} onCorner={onOverlayCorner} onAutoStart={onAutoStart}
        />
        <button onClick={onToggleBypass} title="Tüm işlemeyi atla" aria-pressed={masterBypass}
          className={`rounded-lg px-2.5 py-1.5 text-[12px] transition ${masterBypass ? "bg-amber-500/20 font-medium text-amber-300" : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"}`}>
          {masterBypass ? "Bypass açık" : "Bypass"}
        </button>
      </div>

      <button onClick={onToggleEngine} disabled={starting} key={isRunning ? "on" : "off"}
        className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-[12.5px] font-medium transition ${
          isRunning ? "engine-burst bg-orange-500 text-nardo-950 shadow-[0_0_18px_-4px_rgb(var(--ac-500)/0.7)] hover:bg-orange-400" : "bg-white/[0.08] text-zinc-200 hover:bg-white/[0.13]"} ${starting ? "cursor-wait opacity-80" : ""}`}>
        {starting ? <Loader2 className="engine-spin h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
        {starting ? "Başlatılıyor" : isRunning ? "Motor açık" : "Motoru başlat"}
      </button>

      {tauri && (
        <div className="ml-1 flex h-full items-stretch">
          <button aria-label="Küçült" onClick={() => win().minimize()} className="flex w-11 items-center justify-center text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100"><Minus className="h-4 w-4" /></button>
          <button aria-label={maxed ? "Önceki boyut" : "Büyüt"} onClick={() => win().toggleMaximize()} className="flex w-11 items-center justify-center text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100">
            {maxed ? <Copy className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
          </button>
          <button aria-label="Kapat (tepsiye küçült)" onClick={() => win().close()} className="flex w-12 items-center justify-center text-zinc-400 transition hover:bg-red-500/80 hover:text-white"><X className="h-4 w-4" /></button>
        </div>
      )}
    </header>
  );
};
