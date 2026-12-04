import React, { useEffect, useRef, useState } from "react";

interface Props {
  label: string;
  db: number;
  min?: number;
  max?: number;
  /** Kazanç azaltma: yukarıdan aşağı dolar */
  reduction?: boolean;
  height?: number;
}

const SEG = 36;

/** Bölmeli LED ölçer, tepe değeri kısa süre tutar */
export const LedMeter: React.FC<Props> = ({ label, db, min = -60, max = 0, reduction = false, height = 132 }) => {
  const [peak, setPeak] = useState(0);
  const hold = useRef(0);
  const span = reduction ? 18 : max - min;
  const level = reduction ? Math.min(18, Math.max(0, db)) / span : Math.max(0, Math.min(1, (db - min) / span));
  const lit = Math.round(level * SEG);

  useEffect(() => {
    if (reduction) return;
    if (lit >= peak) { setPeak(lit); hold.current = performance.now(); }
    else if (performance.now() - hold.current > 1200) setPeak((p) => Math.max(lit, p - 1));
  }, [lit]); // eslint-disable-line react-hooks/exhaustive-deps

  const clip = !reduction && db >= -0.5;
  const color = (i: number) => {
    if (reduction) return "rgb(var(--ac-400))";
    const f = i / SEG;
    if (f > 0.93) return "rgb(var(--clip))";
    if (f > 0.75) return "rgb(var(--ac-400))";
    return "rgb(var(--sage))";
  };
  const text = reduction ? db.toFixed(1) : db <= min + 0.5 ? "−∞" : db.toFixed(1);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex w-3 flex-col gap-[2px] rounded-[3px] bg-black/30 p-[2px] ring-1 ring-white/5" style={{ height }}>
        {Array.from({ length: SEG }, (_, k) => {
          const i = reduction ? k : SEG - 1 - k;
          const on = reduction ? k < lit : i < lit;
          const isPeak = !reduction && i === peak - 1 && peak > 1;
          return (
            <span key={k} className="min-h-0 flex-1 rounded-[1px]"
              style={{ background: on || isPeak ? color(i) : "rgb(255 255 255 / 0.06)", opacity: on ? 1 : isPeak ? 0.9 : 1 }} />
          );
        })}
      </div>
      <span className={`text-[11px] tabular-nums ${clip ? "text-[rgb(var(--clip))]" : "text-zinc-300"}`}>{text}</span>
      <span className="text-[11px] text-zinc-500">{label}</span>
    </div>
  );
};
