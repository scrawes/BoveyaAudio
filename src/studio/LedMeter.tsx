import React, { useEffect, useRef } from "react";
import { themeColor } from "../lib/theme";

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

/** Yüksek çözünürlüklü kanvas LED ölçer, tepe tutma ve yumuşak düşüş */
export const LedMeter: React.FC<Props> = React.memo(({ label, db, min = -60, max = 0, reduction = false, height = 132 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peakRef = useRef({ seg: 0, holdAt: 0 });
  const span = reduction ? 18 : max - min;
  const level = reduction ? Math.min(18, Math.max(0, db)) / span : Math.max(0, Math.min(1, (db - min) / span));
  const lit = Math.round(level * SEG);
  const clip = !reduction && db >= -0.5;
  const text = reduction ? db.toFixed(1) : db <= min + 0.5 ? "−∞" : db.toFixed(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 12;
    const h = height;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const now = performance.now();
    const pk = peakRef.current;
    if (!reduction) {
      if (lit >= pk.seg) {
        pk.seg = lit;
        pk.holdAt = now;
      } else if (now - pk.holdAt > 1100) {
        pk.seg = Math.max(lit, pk.seg - 1);
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pad = 2;
    const gap = 1.5;
    const innerW = w - pad * 2;
    const segH = (h - pad * 2 - gap * (SEG - 1)) / SEG;

    const sage = themeColor("--sage", 1);
    const ac = themeColor("--ac-400", 1);
    const clipCol = themeColor("--clip", 1);
    const dim = "rgba(255, 255, 255, 0.065)";

    for (let k = 0; k < SEG; k++) {
      const i = reduction ? k : SEG - 1 - k;
      const on = reduction ? k < lit : i < lit;
      const isPeak = !reduction && i === pk.seg - 1 && pk.seg > 1;
      const y = pad + k * (segH + gap);

      let fill = dim;
      if (on || isPeak) {
        if (reduction) {
          fill = ac;
        } else {
          const f = i / SEG;
          fill = f > 0.92 ? clipCol : f > 0.74 ? ac : sage;
        }
      }
      ctx.globalAlpha = on ? 1 : isPeak ? 0.9 : 1;
      ctx.fillStyle = fill;
      ctx.fillRect(pad, y, innerW, Math.max(1, segH));
    }
    ctx.globalAlpha = 1;
  }, [lit, height, reduction]);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="rounded-[4px] bg-black/35 ring-1 ring-white/[0.06]" style={{ height }}>
        <canvas ref={canvasRef} style={{ width: 12, height }} className="block" />
      </div>
      <span className={`text-[11px] font-medium tabular-nums ${clip ? "text-[rgb(var(--clip))]" : "text-zinc-200"}`}>{text}</span>
      <span className="text-[10.5px] text-zinc-500">{label}</span>
    </div>
  );
});
