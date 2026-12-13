import React, { useEffect, useRef } from "react";
import { accent, themeColor } from "../lib/theme";

interface VisualizerCanvasProps {
  spectrum: number[];
  eqSpectrum?: number[];
  isRunning: boolean;
  masterBypass: boolean;
}

const BARS = 28;

export const VisualizerCanvas: React.FC<VisualizerCanvasProps> = React.memo(({
  spectrum,
  eqSpectrum,
  isRunning,
  masterBypass,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const smoothRef = useRef<Float32Array>(new Float32Array(BARS));
  const peaksRef = useRef<Float32Array>(new Float32Array(BARS));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (sizeRef.current.w !== rect.width || sizeRef.current.h !== rect.height || sizeRef.current.dpr !== dpr) {
        sizeRef.current = { w: rect.width, h: rect.height, dpr };
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h, dpr } = sizeRef.current;
    if (w <= 0 || h <= 0) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = Math.round((h / 4) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const useEq = eqSpectrum && eqSpectrum.length >= 16;
    const src = useEq ? eqSpectrum : spectrum;
    const gap = 3;
    const barWidth = Math.max(2.5, (w - gap * (BARS - 1)) / BARS);
    const smooth = smoothRef.current;
    const peaks = peaksRef.current;

    const grad = ctx.createLinearGradient(0, 6, 0, h);
    if (masterBypass) {
      grad.addColorStop(0, themeColor("--z-400", 0.85));
      grad.addColorStop(1, themeColor("--z-500", 0.14));
    } else {
      grad.addColorStop(0, accent(0.95));
      grad.addColorStop(0.55, accent(0.68));
      grad.addColorStop(1, accent(0.12));
    }
    const capColor = masterBypass ? themeColor("--z-400", 0.7) : themeColor("--ac-300", 0.85);

    for (let i = 0; i < BARS; i++) {
      let target = 0.04;
      if (isRunning && src.length > 0) {
        const s0 = Math.floor((i / BARS) * src.length);
        const s1 = Math.max(s0 + 1, Math.floor(((i + 1) / BARS) * src.length));
        let mx = 0;
        for (let k = s0; k < s1; k++) mx = Math.max(mx, src[k] ?? 0);
        target = Math.max(0.04, Math.min(1, mx));
      }

      smooth[i] = target > smooth[i] ? smooth[i] + (target - smooth[i]) * 0.65 : smooth[i] + (target - smooth[i]) * 0.25;
      if (smooth[i] >= peaks[i]) peaks[i] = smooth[i];
      else peaks[i] = Math.max(smooth[i], peaks[i] - 0.015);

      const barHeight = smooth[i] * (h - 14);
      const x = i * (barWidth + gap);
      const y = h - barHeight;

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, [2.5, 2.5, 0, 0]);
      ctx.fill();

      if (isRunning && peaks[i] > 0.08) {
        const py = Math.max(4, h - peaks[i] * (h - 14) - 2.5);
        ctx.fillStyle = capColor;
        ctx.fillRect(x, py, barWidth, 1.5);
      }
    }
  }, [spectrum, eqSpectrum, isRunning, masterBypass]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[11px] bg-black/20 p-2">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute right-2.5 top-1.5 flex items-center gap-1.5 text-[9.5px] tracking-wide text-zinc-500">
        <span>20 Hz</span>
        <span>·</span>
        <span>1 kHz</span>
        <span>·</span>
        <span>20 kHz</span>
      </div>
    </div>
  );
});
