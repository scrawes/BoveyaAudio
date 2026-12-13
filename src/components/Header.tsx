import React from "react";
import { Power, Save, RotateCcw, Mic, MicOff, Minus, Square, Copy, X, SlidersHorizontal, Music2, Loader2 } from "lucide-react";
import { OverlayMenu } from "./OverlayMenu";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { DspPreset, OverlayCorner, OverlayStyle } from "../types/dsp";
import { useTelemetrySlice } from "../lib/telemetryStore";

export type View = "studio" | "soundpad";

interface HeaderProps {
  view: View;
  onView: (v: View) => void;
  isRunning: boolean;
  starting?: boolean;
  masterBypass: boolean;
  presets: DspPreset[];
  activePresetId: string;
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

const HeaderTelemetry: React.FC<{ isRunning: boolean; masterBypass: boolean; muted: boolean }> = React.memo(
  ({ isRunning, masterBypass, muted }) => {
    const cpu = useTelemetrySlice((t) => Math.round(t.cpuLoadPercent * 10) / 10);
    const lat = useTelemetrySlice((t) => Math.round(t.latencyMs * 10) / 10);
    const dotCls = !isRunning
      ? "bg-zinc-600"
      : muted
        ? "bg-red-400"
        : masterBypass
          ? "bg-amber-400"
          : "bg-[rgb(var(--sage))] live-dot";

    return (
      <div className="hidden items-center gap-2 rounded-full border border-white/[0.06] bg-black/30 px-3 py-1 text-[11.5px] text-zinc-400 min-[1140px]:flex">
        <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
        <span className="whitespace-nowrap">
          DSP <strong className="font-medium text-zinc-200">{isRunning ? `${cpu.toFixed(1)}%` : "—"}</strong>
        </span>
        <span className="text-zinc-600">·</span>
        <span className="whitespace-nowrap tabular-nums">
          <strong className="font-medium text-zinc-200">{isRunning ? `${lat.toFixed(1)} ms` : "Hazır"}</strong>
        </span>
      </div>
    );
  }
);

export const Header: React.FC<HeaderProps> = React.memo(({
  view,
  onView,
  isRunning,
  starting,
  masterBypass,
  presets,
  activePresetId,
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
    <header data-tauri-drag-region className="relative z-30 flex h-12 shrink-0 select-none items-center gap-2 border-b border-white/[0.065] bg-nardo-900/85 pl-4 backdrop-blur-md">
      {isRunning && <span key="sweep" aria-hidden className="engine-sweep pointer-events-none absolute inset-x-0 bottom-[-1px] h-px bg-gradient-to-r from-transparent via-orange-400 to-transparent" />}

      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img data-tauri-drag-region src="/logo.svg" alt="" className="h-6 w-6 rounded-md shadow-sm shadow-black/40" draggable={false} />
        <span data-tauri-drag-region className="text-[15px] tracking-tight text-zinc-100">
          <strong className="font-semibold">Boveya</strong>
          <span className="ml-1 font-light text-zinc-400">Audio</span>
        </span>
        <span data-tauri-drag-region className="hidden rounded-full border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[9.5px] font-medium tracking-wide text-zinc-400 sm:inline-block">
          1.0.1
        </span>
      </div>

      <nav className="ml-3 flex items-center rounded-full border border-white/[0.06] bg-black/30 p-0.5" aria-label="Görünüm">
        {([["studio", "Stüdyo", SlidersHorizontal], ["soundpad", "Soundpad", Music2]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => onView(id)} aria-pressed={view === id}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] transition ${view === id ? "bg-orange-500 font-medium text-nardo-950 shadow-sm" : "text-zinc-400 hover:text-zinc-100"}`}>
            <Icon className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </nav>

      <div data-tauri-drag-region className="h-full min-w-3 flex-1" />

      <HeaderTelemetry isRunning={isRunning} masterBypass={masterBypass} muted={muted} />

      <select
        value={activePresetId}
        aria-label="Aktif profil"
        onChange={(e) => {
          const found = presets.find((p) => p.id === e.target.value);
          if (found) onSelectPreset(found);
        }}
        className="pro-select w-40 shrink px-2.5 py-1.5 text-[12px]"
      >
        {presets.map((preset) => (
          <option key={preset.id} value={preset.id}>[{preset.tag}] {preset.name}</option>
        ))}
      </select>

      <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.05] bg-black/20 p-0.5">
        <button onClick={onSaveCustomPreset} title="Mevcut ayarı profil olarak kaydet" aria-label="Profil kaydet"
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"><Save className="h-3.5 w-3.5" /></button>
        <button onClick={onReset} title="Varsayılana sıfırla" aria-label="Sıfırla"
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"><RotateCcw className="h-3.5 w-3.5" /></button>
        <button onClick={onToggleMute} title="Mikrofonu sustur / aç" aria-label="Sustur" aria-pressed={muted}
          className={`rounded-lg p-1.5 transition ${muted ? "bg-red-500/20 text-red-300" : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"}`}>
          {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
        <OverlayMenu
          on={overlayOn} style={overlayStyle} corner={overlayCorner} autoStart={autoStart} cpu={overlayCpu}
          onCpu={onOverlayCpu} onOn={onOverlayOn} onStyle={onOverlayStyle} onCorner={onOverlayCorner} onAutoStart={onAutoStart}
        />
        <button onClick={onToggleBypass} title="Tüm işlemeyi atla" aria-pressed={masterBypass}
          className={`rounded-lg px-2 py-1 text-[11.5px] transition ${masterBypass ? "bg-amber-500/20 font-medium text-amber-300" : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"}`}>
          {masterBypass ? "Bypass açık" : "Bypass"}
        </button>
      </div>

      <button onClick={onToggleEngine} disabled={starting} key={isRunning ? "on" : "off"}
        className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-[12px] font-medium transition ${
          isRunning ? "engine-burst bg-orange-500 text-nardo-950 shadow-[0_0_20px_-4px_rgb(var(--ac-500)/0.65)] hover:bg-orange-400" : "border border-white/[0.08] bg-white/[0.07] text-zinc-100 hover:bg-white/[0.12]"} ${starting ? "cursor-wait opacity-80" : ""}`}>
        {starting ? <Loader2 className="engine-spin h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
        {starting ? "Başlatılıyor" : isRunning ? "Motor açık" : "Motoru başlat"}
      </button>

      {tauri && (
        <div className="ml-0.5 flex h-full items-stretch">
          <button aria-label="Küçült" onClick={() => win().minimize()} className="flex w-10 items-center justify-center text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100"><Minus className="h-3.5 w-3.5" /></button>
          <button aria-label={maxed ? "Önceki boyut" : "Büyüt"} onClick={() => win().toggleMaximize()} className="flex w-10 items-center justify-center text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100">
            {maxed ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
          </button>
          <button aria-label="Kapat (tepsiye küçült)" onClick={() => win().close()} className="flex w-11 items-center justify-center text-zinc-400 transition hover:bg-red-500/80 hover:text-white"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </header>
  );
});
