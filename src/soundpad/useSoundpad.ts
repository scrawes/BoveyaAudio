import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export interface Pad {
  id: string;
  name: string;
  path: string;
  /** 0..1.5 */
  volume: number;
  color: number;
  /** Tauri hızlandırıcı biçimi, örn. "Ctrl+Alt+1" */
  hotkey?: string;
  loop: boolean;
}

export const PAD_COLORS = ["#d0b57c", "#90b09c", "#cc7268", "#8fa3b5", "#b49bb5", "#d1a07a"];
export const AUDIO_EXT = ["mp3", "wav", "ogg", "flac", "m4a", "aac"];

const PADS_KEY = "boveya-pads";
const MASTER_KEY = "boveya-pad-master";
const MON_KEY = "boveya-pad-monitor";
const STOP_KEY = "boveya-pad-stopkey";
const MUTE_KEY = "boveya-mutekey";

const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const read = <T,>(key: string, def: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : def;
  } catch {
    return def;
  }
};
const write = (key: string, v: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* yoksay */ }
};

export const fileName = (p: string) => p.split(/[\\/]/).pop() ?? p;
export const baseName = (p: string) => fileName(p).replace(/\.[^.]+$/, "");
export const hasAudioExt = (p: string) => AUDIO_EXT.includes((p.split(".").pop() ?? "").toLowerCase());

/** Klavye olayından Tauri kısayol dizesi üretir; desteklenmeyen tuşta null döner */
export function accelFromEvent(e: KeyboardEvent | React.KeyboardEvent): string | null {
  const c = e.code;
  let key: string | null = null;
  if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
  else if (/^Digit\d$/.test(c)) key = c.slice(5);
  else if (/^Numpad\d$/.test(c)) key = c;
  else if (/^F([1-9]|1\d|2[0-4])$/.test(c)) key = c;
  else if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(c)) key = c;
  if (!key) return null;
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean) as string[];
  return [...mods, key].join("+");
}

export const prettyAccel = (a?: string) => (a ? a.replace(/Numpad(\d)/, "Num $1").replace("Arrow", "").replace("Space", "Boşluk") : "");

export interface SoundpadApi {
  pads: Pad[];
  playing: Record<string, number>;
  durations: Record<string, number>;
  errors: Record<string, string>;
  notice: string;
  master: number;
  monitor: string;
  stopKey?: string;
  muteKey?: string;
  hotkeyErrors: Record<string, string>;
  setMaster: (v: number) => void;
  setMonitor: (id: string) => void;
  setStopKey: (k?: string) => void;
  setMuteKey: (k?: string) => void;
  addPaths: (paths: string[]) => void;
  update: (id: string, p: Partial<Pad>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  stopAll: () => void;
  clearNotice: () => void;
}

/** Soundpad durumu, kayıtlı sesler, kısayollar ve çalma denetimi. Uygulama açıkken her zaman çalışır. */
export function useSoundpad(onMute?: () => void, activeView = true): SoundpadApi {
  const onMuteRef = useRef(onMute);
  onMuteRef.current = onMute;
  const [pads, setPads] = useState<Pad[]>(() => read<Pad[]>(PADS_KEY, []));
  const [master, setMasterState] = useState<number>(() => read<number>(MASTER_KEY, 1));
  const [monitor, setMonitorState] = useState<string>(() => read<string>(MON_KEY, ""));
  const [stopKey, setStopKeyState] = useState<string | undefined>(() => read<string | undefined>(STOP_KEY, undefined));
  const [muteKey, setMuteKeyState] = useState<string | undefined>(() => read<string | undefined>(MUTE_KEY, undefined));
  const [playing, setPlaying] = useState<Record<string, number>>({});
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hotkeyErrors, setHotkeyErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const loaded = useRef<Map<string, string>>(new Map());
  const padsRef = useRef(pads);
  padsRef.current = pads;

  useEffect(() => write(PADS_KEY, pads), [pads]);

  // Sesleri arka uçta çözülmüş halde tut
  useEffect(() => {
    if (!isTauri()) return;
    for (const p of pads) {
      if (loaded.current.get(p.id) === p.path) continue;
      loaded.current.set(p.id, p.path);
      invoke<{ durationSecs: number }>("soundpad_load", { id: p.id, path: p.path })
        .then((r) => {
          setDurations((d) => ({ ...d, [p.id]: r.durationSecs }));
          setErrors((e) => { const { [p.id]: _, ...rest } = e; return rest; });
        })
        .catch((err) => {
          loaded.current.delete(p.id);
          setErrors((e) => ({ ...e, [p.id]: String(err) }));
        });
    }
  }, [pads]);

  const pollPlaying = useCallback(() => {
    if (!isTauri() || document.hidden) return;
    invoke<{ id: string; progress: number }[]>("soundpad_playing")
      .then((list) => {
        const next: Record<string, number> = {};
        for (const x of list) next[x.id] = x.progress;
        setPlaying((prev) => {
          const a = Object.keys(prev);
          const b = Object.keys(next);
          if (a.length === 0 && b.length === 0) return prev;
          return next;
        });
      })
      .catch(() => {});
  }, []);

  const play = useCallback((id: string) => {
    const p = padsRef.current.find((x) => x.id === id);
    if (!p || !isTauri()) return;
    invoke("soundpad_play", { id, volume: p.volume, looping: p.loop })
      .then(() => {
        setNotice("");
        pollPlaying();
      })
      .catch((err) => setNotice(String(err)));
  }, [pollPlaying]);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const toggle = useCallback((id: string) => {
    if (id in playingRef.current) {
      if (isTauri()) invoke("soundpad_stop", { id }).catch(() => {});
      setPlaying((s) => { const { [id]: _, ...rest } = s; return rest; });
    } else {
      play(id);
    }
  }, [play]);

  const stopAll = useCallback(() => {
    if (isTauri()) invoke("soundpad_stop_all").catch(() => {});
    setPlaying({});
  }, []);

  const hasPlaying = Object.keys(playing).length > 0;
  const hasPads = pads.length > 0;

  // Çalan sesleri uyarlanabilir hızda izle (boşta veya gizliyken gereksiz IPC yapmaz)
  useEffect(() => {
    if (!isTauri() || !hasPads) return;
    const intervalMs = hasPlaying || activeView ? 100 : 600;
    const t = setInterval(pollPlaying, intervalMs);
    return () => clearInterval(t);
  }, [hasPads, hasPlaying, activeView, pollPlaying]);

  const setMaster = useCallback((v: number) => {
    setMasterState(v);
    write(MASTER_KEY, v);
    if (isTauri()) invoke("soundpad_set_master", { volume: v }).catch(() => {});
  }, []);
  useEffect(() => {
    if (isTauri()) invoke("soundpad_set_master", { volume: master }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setMonitor = useCallback((id: string) => {
    setMonitorState(id);
    write(MON_KEY, id);
    if (isTauri()) {
      invoke("soundpad_set_monitor", { outputId: id || null })
        .then(() => setNotice(""))
        .catch((err) => { setNotice(String(err)); setMonitorState(""); write(MON_KEY, ""); });
    }
  }, []);
  useEffect(() => {
    if (monitor && isTauri()) invoke("soundpad_set_monitor", { outputId: monitor }).catch(() => { setMonitorState(""); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setMuteKey = useCallback((k?: string) => { setMuteKeyState(k); write(MUTE_KEY, k); }, []);
  const setStopKey = useCallback((k?: string) => { setStopKeyState(k); write(STOP_KEY, k); }, []);

  // Genel kısayollar: yalnızca kısayol haritası değiştiğinde yeniden kaydedilir
  const keys = useMemo(
    () => JSON.stringify([pads.map((p) => [p.id, p.hotkey]), stopKey, muteKey]),
    [pads, stopKey, muteKey]
  );
  const stopKeyRef = useRef(stopKey);
  stopKeyRef.current = stopKey;
  const muteKeyRef = useRef(muteKey);
  muteKeyRef.current = muteKey;

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    (async () => {
      try {
        const gs = await import("@tauri-apps/plugin-global-shortcut");
        await gs.unregisterAll();
        const errs: Record<string, string> = {};
        const used = new Set<string>();
        const reg = async (acc: string, owner: string, fn: () => void) => {
          if (cancelled) return;
          if (used.has(acc)) { errs[owner] = "Bu tuş başka bir ses için kullanılıyor."; return; }
          used.add(acc);
          try { await gs.register(acc, (e) => { if (e.state === "Pressed") fn(); }); }
          catch { errs[owner] = "Bu tuş kaydedilemedi, başka bir uygulama kullanıyor olabilir."; }
        };
        for (const p of padsRef.current) if (p.hotkey) await reg(p.hotkey, p.id, () => toggle(p.id));
        if (stopKeyRef.current) await reg(stopKeyRef.current, "stop", stopAll);
        if (muteKeyRef.current) await reg(muteKeyRef.current, "mute", () => onMuteRef.current?.());
        if (!cancelled) setHotkeyErrors(errs);
      } catch { /* eklenti yoksa sessizce geç */ }
    })();
    return () => { cancelled = true; };
  }, [keys, toggle, stopAll]);

  const addPaths = useCallback((paths: string[]) => {
    const good = paths.filter(hasAudioExt);
    if (good.length < paths.length) setNotice("Yalnızca MP3, WAV, OGG, FLAC, M4A ve AAC dosyaları eklenebilir.");
    if (!good.length) return;
    setPads((cur) => {
      const have = new Set(cur.map((p) => p.path));
      const add: Pad[] = good.filter((g) => !have.has(g)).map((g, i) => ({
        id: `p${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 5)}`,
        name: baseName(g).slice(0, 40),
        path: g,
        volume: 1,
        color: (cur.length + i) % PAD_COLORS.length,
        loop: false,
      }));
      return [...cur, ...add];
    });
  }, []);

  const update = useCallback((id: string, patch: Partial<Pad>) => {
    setPads((cur) => cur.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const remove = useCallback((id: string) => {
    setPads((cur) => cur.filter((p) => p.id !== id));
    loaded.current.delete(id);
    if (isTauri()) invoke("soundpad_forget", { id }).catch(() => {});
  }, []);

  return {
    pads, playing, durations, errors, notice, master, monitor, stopKey, muteKey, hotkeyErrors,
    setMaster, setMonitor, setStopKey, setMuteKey, addPaths, update, remove, toggle, stopAll,
    clearNotice: () => setNotice(""),
  };
}
