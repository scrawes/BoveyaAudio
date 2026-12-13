import React, { useId, useRef } from "react";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueText: string;
  /** Çift tıklayınca dönülecek değer */
  def?: number;
  disabled?: boolean;
  size?: number;
  onChange: (v: number) => void;
}

const A0 = -135;
const A1 = 135;
const pt = (cx: number, cy: number, r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};
const arc = (cx: number, cy: number, r: number, a: number, b: number) => {
  if (Math.abs(b - a) < 0.01) return "";
  const [x0, y0] = pt(cx, cy, r, a);
  const [x1, y1] = pt(cx, cy, r, b);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

/** Sürükle, tekerlekle ya da ok tuşlarıyla ayarlanan hassas döner düğme */
export const Knob: React.FC<Props> = React.memo(({ label, value, min, max, step, valueText, def, disabled, size = 58, onChange }) => {
  const gradId = useId();
  const drag = useRef<{ y: number; v: number } | null>(null);
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));
  const set = (v: number) => onChange(+clamp(v).toFixed(4));
  const t = (value - min) / (max - min);
  const ang = A0 + (A1 - A0) * Math.max(0, Math.min(1, t));
  const bipolar = min < 0 && max > 0;
  const zero = A0 + (A1 - A0) * ((0 - min) / (max - min));
  const c = size / 2;
  const r = c - 7;
  const bodyR = r - 5.5;
  const [kx, ky] = pt(c, c, Math.max(2, bodyR - 11), ang);
  const [tx, ty] = pt(c, c, bodyR - 3, ang);
  const ticks = [-135, 0, 135];

  return (
    <div style={{ width: size + 16 }} className={`group flex flex-col items-center gap-1 ${disabled ? "opacity-35" : ""}`}>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        className="touch-none select-none rounded-full outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-orange-400/70 active:scale-[0.98]"
        style={{ width: size, height: size, cursor: disabled ? "default" : "ns-resize" }}
        onPointerDown={(e) => {
          if (disabled) return;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, v: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const span = e.shiftKey ? 700 : 180;
          set(drag.current.v + ((drag.current.y - e.clientY) / span) * (max - min));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => !disabled && def !== undefined && set(def)}
        onWheel={(e) => {
          if (!disabled) set(value + (e.deltaY < 0 ? 1 : -1) * step * (e.shiftKey ? 1 : Math.max(1, (max - min) / step / 60)));
        }}
        onKeyDown={(e) => {
          const k = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : 0;
          if (k) {
            e.preventDefault();
            set(value + k * step * (e.shiftKey ? 10 : 1));
          }
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <defs>
            <radialGradient id={gradId} cx="34%" cy="26%" r="85%">
              <stop offset="0" stopColor="#43464d" />
              <stop offset="0.52" stopColor="#26282d" />
              <stop offset="1" stopColor="#151619" />
            </radialGradient>
          </defs>
          {ticks.map((d) => {
            const [t0x, t0y] = pt(c, c, r + 2.5, d);
            const [t1x, t1y] = pt(c, c, r + 4.5, d);
            return <line key={d} x1={t0x} y1={t0y} x2={t1x} y2={t1y} stroke="rgb(255 255 255 / 0.14)" strokeWidth="1" strokeLinecap="round" />;
          })}
          <path d={arc(c, c, r, A0, A1)} stroke="rgb(255 255 255 / 0.08)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path
            d={bipolar ? arc(c, c, r, Math.min(zero, ang), Math.max(zero, ang)) : arc(c, c, r, A0, ang)}
            stroke="rgb(var(--ac-400))"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx={c} cy={c} r={bodyR} fill={`url(#${gradId})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" />
          <circle cx={c} cy={c} r={Math.max(2, bodyR - 2.2)} fill="none" stroke="rgb(0 0 0 / 0.45)" strokeWidth="1" />
          <line x1={kx} y1={ky} x2={tx} y2={ty} stroke="rgb(var(--ac-300))" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <span className="text-[11px] text-zinc-400 transition-colors group-hover:text-zinc-300">{label}</span>
      <span className="text-[11.5px] font-medium tabular-nums text-zinc-100">{valueText}</span>
    </div>
  );
});
