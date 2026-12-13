import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Trash2, Plus, Crosshair } from "lucide-react";
import { AutoRule, DspPreset } from "../types/dsp";

interface Props {
  enabled: boolean;
  onToggle: () => void;
  rules: AutoRule[];
  onRules: (r: AutoRule[]) => void;
  presets: DspPreset[];
  currentExe: string;
}

const SUGGESTIONS = [
  "discord.exe",
  "obs64.exe",
  "zoom.exe",
  "ms-teams.exe",
  "teams.exe",
  "chrome.exe",
  "msedge.exe",
  "spotify.exe",
  "valorant-win64-shipping.exe",
  "cs2.exe",
  "fortniteclient-win64-shipping.exe",
];

export const AutoProfile: React.FC<Props> = ({ enabled, onToggle, rules, onRules, presets, currentExe }) => {
  const [exe, setExe] = useState("");
  const [presetId, setPresetId] = useState(presets[0]?.id ?? "");
  const [count, setCount] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const add = () => {
    const name = exe.trim().toLowerCase();
    if (!name || !presetId) return;
    const file = name.endsWith(".exe") ? name : `${name}.exe`;
    onRules([...rules.filter((r) => r.exe !== file), { id: `r-${Date.now()}`, exe: file, presetId }]);
    setExe("");
  };

  // 5 saniye içinde hedef uygulamaya geçilir; öndeki uygulamanın adı alana yazılır
  const capture = () => {
    setCount(5);
    let left = 5;
    window.clearInterval(timer.current);
    timer.current = window.setInterval(async () => {
      left -= 1;
      setCount(left);
      if (left <= 0) {
        window.clearInterval(timer.current);
        const name = await invoke<string | null>("get_foreground_app").catch(() => null);
        if (name) setExe(name);
      }
    }, 1000);
  };

  const presetIds = new Set(presets.map((p) => p.id));

  return (
    <section className="space-y-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="pro-title text-[22px] leading-tight text-zinc-100">Otomatik Profil</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-400">
            Öndeki uygulamaya göre profil kendiliğinden değişir; uygulama simge durumuna küçültüldüğünde de çalışır.
            {currentExe && (
              <>
                {" "}
                Şu an öndeki: <span className="font-mono text-orange-300">{currentExe}</span>
              </>
            )}
          </p>
        </div>
        <label className="mt-2 flex shrink-0 cursor-pointer items-center gap-2 text-[12px] text-zinc-400">
          {enabled ? "Açık" : "Kapalı"}
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Otomatik profili aç/kapat"
            onClick={onToggle}
            className={`relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer rounded-full transition-colors ${enabled ? "bg-orange-500" : "bg-white/10"}`}
          >
            <span className={`absolute top-[3px] h-3 w-3 rounded-full transition-all ${enabled ? "left-[17px] bg-nardo-950" : "left-[3px] bg-zinc-400"}`} />
          </button>
        </label>
      </header>

      <div className="pro-plate space-y-2.5 p-4">
        {rules.length === 0 && (
          <p className="pro-inset p-3 text-[12px] text-zinc-500">
            Henüz kural yok. Aşağıdan bir uygulama ve profil seçerek ilk kuralı ekleyin.
          </p>
        )}
        {rules.map((r) => {
          const missing = !presetIds.has(r.presetId);
          return (
            <div key={r.id} className="pro-inset flex items-center gap-2.5 px-3 py-2 text-xs">
              <span className="w-52 truncate font-mono text-zinc-200">{r.exe}</span>
              <span className="text-zinc-500">→</span>
              <select
                value={r.presetId}
                onChange={(e) => onRules(rules.map((x) => (x.id === r.id ? { ...x, presetId: e.target.value } : x)))}
                className={`pro-select min-w-0 flex-1 px-2.5 py-1.5 text-[12px] ${missing ? "border-amber-500/40 text-amber-300" : ""}`}
              >
                {missing && <option value={r.presetId}>Silinmiş profil (yeniden seçin)</option>}
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <button
                onClick={() => onRules(rules.filter((x) => x.id !== r.id))}
                aria-label="Kuralı sil"
                className="rounded-md p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            list="boveya-exes"
            value={exe}
            onChange={(e) => setExe(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="uygulama.exe"
            className="w-48 rounded-lg border border-white/[0.08] bg-black/30 px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-orange-500/60"
          />
          <datalist id="boveya-exes">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value)}
            className="pro-select min-w-[140px] flex-1 px-2.5 py-1.5 text-xs"
          >
            {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button
            onClick={capture}
            title="5 saniye içinde hedef uygulamaya geçin"
            className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-orange-500/50 hover:text-zinc-100"
          >
            <Crosshair className="h-3.5 w-3.5 text-orange-400" />
            {count > 0 ? `${count}…` : "Öndekini yakala"}
          </button>
          <button
            onClick={add}
            className="flex items-center gap-1 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-nardo-950 transition hover:bg-orange-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Ekle
          </button>
        </div>
      </div>
    </section>
  );
};
