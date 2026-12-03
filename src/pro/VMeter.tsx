import React, { useEffect, useRef, useState } from "react";

interface Props {
  label: string;
  db: number;
  min?: number;
  max?: number;
  /** Kazanç azaltma ölçeri: yukarıdan aşağı dolar */
  reduction?: boolean;
  height?: number;
}

/** Tepe tutmalı dikey ölçer */
export const VMeter: React.FC<Props> = ({ label, db, min = -60, max = 0, reduction = false, height = 150 }) => {
  const [peak, setPeak] = useState(min);
  const hold = useRef(0);
  const val = reduction ? Math.min(db, 24) : Math.max(min, Math.min(max, db));
  const ratio = reduction ? val / 24 : (val - min) / (max - min);

  useEffect(() => {
    if (reduction) return;
    if (val >= peak) {
      setPeak(val);
      hold.current = performance.now();
    } else if (performance.now() - hold.current > 1200) {
      setPeak((p) => Math.max(val, p - 1.2));
    }
  }, [val]); // eslint-disable-line react-hooks/exhaustive-deps

  const clip = !reduction && db >= -0.5;
  const peakRatio = (peak - min) / (max - min);
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-3.5 overflow-hidden rounded-sm bg-nardo-950 ring-1 ring-nardo-700" style={{ height }}>
        <div
          className={`absolute inset-x-0 ${reduction ? "top-0 bg-amber-400" : clip ? "bottom-0 bg-red-500" : "bottom-0 bg-gradient-to-t from-orange-600 via-orange-500 to-orange-300"}`}
          style={{ height: `${Math.max(0, Math.min(1, ratio)) * 100}%`, transition: "height 60ms linear" }}
        />
        {!reduction && peak > min + 1 && (
          <div className="absolute inset-x-0 h-0.5 bg-white/90" style={{ bottom: `${Math.max(0, Math.min(1, peakRatio)) * 100}%` }} />
        )}
      </div>
      <span className="font-mono text-[10px] text-zinc-300">{reduction ? val.toFixed(1) : val <= min + 0.5 ? "-∞" : val.toFixed(1)}</span>
      <span className="text-[10px] text-zinc-500">{label}</span>
    </div>
  );
};
