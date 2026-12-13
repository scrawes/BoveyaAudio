import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Square, Pencil, Headphones, Volume2, X, Trash2, Repeat, Keyboard, FolderOpen, Search } from "lucide-react";
import { AudioDeviceInfo } from "../types/dsp";
import { isVirtualMicOut } from "../lib/deviceName";
import { Pad, PAD_COLORS, AUDIO_EXT, SoundpadApi, accelFromEvent, prettyAccel, fileName } from "./useSoundpad";

const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

interface Props {
  sp: SoundpadApi;
  outputs: AudioDeviceInfo[];
  engineOn: boolean;
  prettyDevice: (n: string) => string;
}

const fmtDur = (s?: number) =>
  s === undefined ? "" : s < 10 ? `${s.toFixed(1)} sn` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const HotkeyButton: React.FC<{ value?: string; error?: string; onChange: (v?: string) => void }> = ({ value, error, onChange }) => {
  const [rec, setRec] = useState(false);
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRec(true)}
          onBlur={() => setRec(false)}
          onKeyDown={(e) => {
            if (!rec) return;
            e.preventDefault();
            if (e.key === "Escape") { setRec(false); return; }
            const a = accelFromEvent(e);
            if (a) { onChange(a); setRec(false); }
          }}
          className={`flex min-w-[136px] items-center gap-2 rounded-lg border px-3 py-1.5 text-[12px] outline-none transition ${
            rec ? "border-orange-500/70 bg-orange-500/10 text-orange-300" : "border-white/[0.08] bg-black/30 text-zinc-200 hover:border-white/20"
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" />
          {rec ? "Tuşa basın…" : value ? prettyAccel(value) : "Tuş ata"}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(undefined)} className="text-[12px] text-zinc-500 hover:text-zinc-100">
            Kaldır
          </button>
        )}
      </div>
      {error && <p className="text-[11px] text-red-300">{error}</p>}
    </div>
  );
};

const Editor: React.FC<{ pad: Pad; sp: SoundpadApi; onClose: () => void }> = ({ pad, sp, onClose }) => {
  const [name, setName] = useState(pad.name);

  const commitAndClose = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== pad.name) {
      sp.update(pad.id, { name: trimmed });
    }
    onClose();
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && commitAndClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-6 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && commitAndClose()}
    >
      <div role="dialog" aria-label="Ses ayarları" className="pro-plate w-full max-w-[420px] space-y-4 bg-nardo-900 p-5">
        <div className="flex items-center justify-between">
          <h3 className="pro-title text-[20px] text-zinc-100">Ses ayarları</h3>
          <button onClick={commitAndClose} aria-label="Kapat" className="rounded-md p-1 text-zinc-500 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1 text-[12px] text-zinc-400">
          Ad
          <input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              const trimmed = name.trim();
              if (trimmed && trimmed !== pad.name) sp.update(pad.id, { name: trimmed });
            }}
            onKeyDown={(e) => e.key === "Enter" && commitAndClose()}
            className="w-full rounded-lg border border-white/[0.08] bg-black/30 px-3 py-2 text-[13px] text-zinc-100 outline-none focus:border-orange-500/60"
          />
        </label>

        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-zinc-400">
            <span>Ses seviyesi</span>
            <span className="tabular-nums text-zinc-200">%{Math.round(pad.volume * 100)}</span>
          </div>
          <input
            type="range"
            className="boveya-slider"
            min={0}
            max={1.5}
            step={0.05}
            value={pad.volume}
            onChange={(e) => sp.update(pad.id, { volume: parseFloat(e.target.value) })}
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-[12px] text-zinc-400">Renk</div>
          <div className="flex gap-2">
            {PAD_COLORS.map((c, i) => (
              <button
                key={c}
                aria-label={`Renk ${i + 1}`}
                onClick={() => sp.update(pad.id, { color: i })}
                className={`h-6 w-6 rounded-full transition ${
                  pad.color === i ? "ring-2 ring-white/75 ring-offset-2 ring-offset-nardo-900" : "opacity-75 hover:opacity-100"
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[12px] text-zinc-400">Kısayol tuşu (başka uygulamadayken de çalışır)</div>
          <HotkeyButton value={pad.hotkey} error={sp.hotkeyErrors[pad.id]} onChange={(v) => sp.update(pad.id, { hotkey: v })} />
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.03] px-3 py-2.5 text-[13px] text-zinc-200">
          <span className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-zinc-400" />
            Döngü (durdurana kadar tekrarla)
          </span>
          <input type="checkbox" checked={pad.loop} onChange={(e) => sp.update(pad.id, { loop: e.target.checked })} />
        </label>

        <p className="truncate text-[11px] text-zinc-500" title={pad.path}>
          {fileName(pad.path)}
        </p>

        <div className="flex items-center justify-between pt-1">
          <button
            onClick={() => {
              sp.remove(pad.id);
              onClose();
            }}
            className="flex items-center gap-1.5 text-[12px] text-red-300 hover:text-red-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Sil
          </button>
          <button onClick={commitAndClose} className="rounded-full bg-orange-500 px-5 py-1.5 text-[12.5px] font-medium text-nardo-950 hover:bg-orange-400">
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
};

export const Soundpad: React.FC<Props> = ({ sp, outputs, engineOn, prettyDevice }) => {
  const [editId, setEditId] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [query, setQuery] = useState("");
  const editPad = sp.pads.find((p) => p.id === editId);
  const addRef = useRef(sp.addPaths);
  addRef.current = sp.addPaths;

  useEffect(() => {
    if (!isTauri()) return;
    let un: (() => void) | undefined;
    let dead = false;
    import("@tauri-apps/api/webview")
      .then(async ({ getCurrentWebview }) => {
        const u = await getCurrentWebview().onDragDropEvent((e) => {
          const t = e.payload.type;
          if (t === "over" || t === "enter") setDrag(true);
          else if (t === "leave") setDrag(false);
          else if (t === "drop") {
            setDrag(false);
            addRef.current(e.payload.paths);
          }
        });
        if (dead) u();
        else un = u;
      })
      .catch(() => {});
    return () => {
      dead = true;
      un?.();
    };
  }, []);

  const pick = async () => {
    if (!isTauri()) return;
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const r = await open({ multiple: true, filters: [{ name: "Ses dosyaları", extensions: AUDIO_EXT }] });
      if (!r) return;
      sp.addPaths(Array.isArray(r) ? r : [r]);
    } catch { /* iptal */ }
  };

  const mon = !!sp.monitor;
  const anyPlaying = Object.keys(sp.playing).length > 0;
  const filteredPads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? sp.pads.filter((p) => p.name.toLowerCase().includes(q)) : sp.pads;
  }, [sp.pads, query]);

  return (
    <main className="relative min-h-0 flex-1 overflow-hidden p-3">
      <div className={`pro-plate flex h-full min-h-0 flex-col overflow-hidden transition ${drag ? "ring-2 ring-orange-400/60" : ""}`}>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 border-b border-white/[0.06] px-6 py-4">
          <div className="mr-auto">
            <h2 className="pro-title text-[22px] leading-tight text-zinc-100">Soundpad</h2>
            <p className="mt-1 text-[12.5px] text-zinc-400">Sesleri tek tıkla ya da kısayol tuşuyla mikrofonuna karıştır.</p>
          </div>

          {sp.pads.length >= 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ses ara..."
                aria-label="Ses ara"
                className="w-36 rounded-full border border-white/[0.07] bg-black/30 py-1.5 pl-8 pr-3 text-[12px] text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-orange-500/60"
              />
            </div>
          )}

          <label className="flex items-center gap-2.5 text-[12px] text-zinc-400" title="Soundpad ses seviyesi">
            <Volume2 className="h-4 w-4" />
            <input
              type="range"
              className="boveya-slider w-24"
              min={0}
              max={1.5}
              step={0.05}
              value={sp.master}
              onChange={(e) => sp.setMaster(parseFloat(e.target.value))}
              aria-label="Soundpad ses seviyesi"
            />
            <span className="w-9 tabular-nums text-zinc-200">%{Math.round(sp.master * 100)}</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                sp.setMonitor(
                  mon
                    ? ""
                    : (outputs.find((o) => o.isDefault && !isVirtualMicOut(o.name)) ??
                        outputs.find((o) => !isVirtualMicOut(o.name)) ??
                        outputs[0])?.id ?? ""
                )
              }
              aria-pressed={mon}
              title="Çaldığın sesleri kendin de duy"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] transition ${
                mon ? "bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/40" : "bg-white/[0.06] text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Headphones className="h-3.5 w-3.5" />
              Kulaklıktan da dinle
            </button>
            {mon && (
              <select
                value={sp.monitor}
                onChange={(e) => sp.setMonitor(e.target.value)}
                aria-label="Kulaklık çıkışı"
                className="pro-select w-40 px-2.5 py-1.5 text-[12px]"
              >
                {outputs.map((o) => (
                  <option key={o.id} value={o.id}>{prettyDevice(o.name)}</option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={sp.stopAll}
              disabled={!anyPlaying}
              className="flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-[12px] text-zinc-300 transition hover:bg-white/10 disabled:opacity-35"
            >
              <Square className="h-3 w-3 fill-current" />
              Hepsini durdur
            </button>
            <button
              onClick={pick}
              className="flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-1.5 text-[12.5px] font-medium text-nardo-950 transition hover:bg-orange-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Ses ekle
            </button>
          </div>
        </div>

        {(sp.notice || (!engineOn && !mon)) && (
          <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-[12px] text-amber-200">
            <span className="flex-1">
              {sp.notice || "Sesler mikrofonuna karışsın diye motoru başlat. Yalnızca kendin dinlemek için kulaklık seçeneğini aç."}
            </span>
            {sp.notice && (
              <button onClick={sp.clearNotice} className="text-amber-300 hover:text-white">
                Kapat
              </button>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {sp.pads.length === 0 ? (
            <button
              onClick={pick}
              className="flex h-full min-h-[240px] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-black/15 text-zinc-400 transition hover:border-orange-400/50 hover:bg-black/25 hover:text-zinc-200"
            >
              <FolderOpen className="h-8 w-8 text-orange-400" />
              <span className="text-[15px] text-zinc-200">Ses dosyalarını buraya sürükle</span>
              <span className="text-[12px]">ya da tıklayıp seç. MP3, WAV, OGG, FLAC, M4A ve AAC desteklenir.</span>
            </button>
          ) : filteredPads.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-[13px] text-zinc-500">
              "{query}" için eşleşen ses bulunamadı.
            </div>
          ) : (
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))" }}>
              {filteredPads.map((p) => {
                const c = PAD_COLORS[p.color % PAD_COLORS.length];
                const on = p.id in sp.playing;
                const err = sp.errors[p.id];
                return (
                  <div key={p.id} className="group relative">
                    <button
                      onClick={() => sp.toggle(p.id)}
                      disabled={!!err}
                      aria-label={`${p.name}: ${on ? "durdur" : "çal"}`}
                      aria-pressed={on}
                      className="relative flex h-[106px] w-full flex-col justify-between overflow-hidden rounded-2xl border p-3.5 text-left transition active:scale-[0.985] disabled:cursor-not-allowed"
                      style={{
                        borderColor: `${c}${on ? "99" : "30"}`,
                        background: `linear-gradient(155deg, ${c}${on ? "38" : "18"}, ${c}${on ? "14" : "06"})`,
                        boxShadow: on ? `0 0 26px -8px ${c}` : "inset 0 1px 0 rgba(255,255,255,0.05)",
                      }}
                    >
                      <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: c, opacity: on ? 0.95 : 0.45 }} />
                      <span className="line-clamp-2 pr-6 text-[13px] font-medium leading-snug text-zinc-100">{p.name}</span>
                      <span className="flex items-center justify-between gap-1 text-[11px] text-zinc-400">
                        <span className="flex items-center gap-1.5">
                          {p.loop && <Repeat className="h-3 w-3 text-zinc-400" />}
                          {err ? <span className="text-red-300">Yüklenemedi</span> : fmtDur(sp.durations[p.id])}
                        </span>
                        {p.hotkey && (
                          <kbd className="rounded-md border border-white/10 bg-black/35 px-1.5 py-0.5 font-sans text-[10px] text-zinc-300">
                            {prettyAccel(p.hotkey)}
                          </kbd>
                        )}
                      </span>
                      {on && (
                        <span className="absolute inset-x-0 bottom-0 h-[3px] bg-black/35">
                          <span
                            className="block h-full transition-[width] duration-100"
                            style={{ width: `${Math.min(100, (sp.playing[p.id] ?? 0) * 100)}%`, background: c }}
                          />
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => setEditId(p.id)}
                      aria-label={`${p.name} ayarları`}
                      title="Düzenle"
                      className="absolute right-2 top-2.5 rounded-md p-1 text-zinc-500 opacity-0 transition hover:bg-black/35 hover:text-zinc-100 focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {err && <p className="mt-1 line-clamp-2 text-[11px] text-red-300">{err}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-white/[0.06] px-6 py-2.5 text-[12px] text-zinc-500">
          <span>Durdurma tuşu</span>
          <HotkeyButton value={sp.stopKey} error={sp.hotkeyErrors.stop} onChange={sp.setStopKey} />
          <span className="ml-2">Mikrofonu sustur tuşu</span>
          <HotkeyButton value={sp.muteKey} error={sp.hotkeyErrors.mute} onChange={sp.setMuteKey} />
          <span className="ml-auto hidden xl:block">Pencereye ses dosyası sürükleyerek de ekleyebilirsin.</span>
        </div>
      </div>
      {editPad && <Editor pad={editPad} sp={sp} onClose={() => setEditId(null)} />}
    </main>
  );
};
