import React, { useEffect, useRef, useState } from "react";
import { PictureInPicture2 } from "lucide-react";
import { OverlayCorner, OverlayStyle } from "../types/dsp";

interface Props {
  on: boolean;
  style: OverlayStyle;
  corner: OverlayCorner;
  autoStart: boolean;
  cpu: boolean;
  onCpu: (v: boolean) => void;
  onOn: (v: boolean) => void;
  onStyle: (v: OverlayStyle) => void;
  onCorner: (v: OverlayCorner) => void;
  onAutoStart: (v: boolean) => void;
}

const STYLES: { id: OverlayStyle; name: string; preview: React.ReactNode }[] = [
  { id: "pill", name: "Etiket", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><b className="text-[8px] text-emerald-400">AKTİF</b></> },
  { id: "dot", name: "Nokta", preview: <i className="h-2 w-2 rounded-full bg-emerald-400" /> },
  { id: "meter", name: "Seviye", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><i className="h-1 w-8 rounded bg-orange-400" /></> },
  { id: "full", name: "Detaylı", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><b className="text-[8px] text-zinc-200">Boveya</b><b className="text-[8px] text-emerald-400">AKTİF</b></> },
];
const CORNERS: OverlayCorner[] = ["tl", "tr", "bl", "br"];

export const OverlayMenu: React.FC<Props> = (p) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const toggle = (v: boolean, set: (b: boolean) => void, label: string) => (
    <button onClick={() => set(!v)} className="flex w-full items-center justify-between gap-3 py-1 text-left text-[12.5px] text-zinc-200">
      {label}
      <span className={`relative inline-flex h-[18px] w-8 shrink-0 rounded-full transition ${v ? "bg-orange-500" : "bg-white/10"}`}>
        <span className={`absolute top-[3px] h-3 w-3 rounded-full transition-all ${v ? "left-[17px] bg-nardo-950" : "left-[3px] bg-zinc-400"}`} />
      </span>
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Overlay ve ayarlar"
        aria-label="Overlay ve ayarlar"
        className={`rounded-lg p-1.5 transition ${p.on ? "bg-orange-500/15 text-orange-300" : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"}`}
      >
        <PictureInPicture2 className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="pro-plate absolute right-0 top-full z-50 mt-2 w-72 space-y-4 bg-nardo-900/95 p-4 shadow-2xl shadow-black/70 backdrop-blur-md">
          {toggle(p.on, p.onOn, "Overlay göster")}
          {toggle(p.cpu, p.onCpu, "CPU (işlem gücü) göstergesi ekle")}

          <div>
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Stil</div>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => p.onStyle(s.id)}
                  className={`rounded-xl border p-2 text-left transition ${
                    p.style === s.id ? "border-orange-500/60 bg-orange-500/10" : "border-white/[0.07] bg-black/20 hover:border-white/20"
                  }`}
                >
                  <div className="mb-1 flex h-6 items-center justify-center gap-1 rounded-full bg-black/70">{s.preview}</div>
                  <div className="text-[11px] text-zinc-300">{s.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Konum</div>
            <div className="grid h-14 grid-cols-2 gap-1.5 rounded-xl border border-white/[0.07] bg-black/25 p-1.5">
              {CORNERS.map((c) => (
                <button
                  key={c}
                  onClick={() => p.onCorner(c)}
                  className={`flex items-center rounded text-[10px] transition ${c.endsWith("l") ? "justify-start pl-1.5" : "justify-end pr-1.5"} ${
                    p.corner === c ? "bg-orange-500/20 text-orange-300" : "text-zinc-500 hover:bg-white/[0.05]"
                  }`}
                >
                  {{ tl: "Sol üst", tr: "Sağ üst", bl: "Sol alt", br: "Sağ alt" }[c]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-3">
            <button onClick={() => { setOpen(false); window.dispatchEvent(new Event("boveya-open-setup")); }}
              className="mb-2 w-full rounded-full border border-white/[0.08] bg-white/[0.06] py-1.5 text-[12px] text-zinc-100 transition hover:bg-white/[0.11]">
              Kurulum sihirbazını aç
            </button>
            {toggle(p.autoStart, p.onAutoStart, "Uygulama açıldığında motoru başlat")}
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
              Pencereyi kapatınca uygulama sistem tepsisine küçülür ve çalışmaya devam eder. Tamamen kapatmak için tepsi simgesine sağ tıkla → Çıkış.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
