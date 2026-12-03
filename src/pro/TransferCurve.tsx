import React from "react";

interface Props {
  threshold: number;
  ratio: number;
  knee: number;
  makeup: number;
  inputDb: number;
  enabled: boolean;
}

const S = 220, LO = -60;
const px = (db: number) => ((Math.max(LO, Math.min(0, db)) - LO) / -LO) * (S - 24) + 16;
const py = (db: number) => S - 16 - ((Math.max(LO, Math.min(0, db)) - LO) / -LO) * (S - 24);

/** Yumuşak dirsekli kompresör eğrisi: giriş seviyesine karşılık çıkış seviyesi */
export const out = (x: number, t: number, r: number, k: number) => {
  if (k > 0 && 2 * (x - t) > -k && 2 * (x - t) < k) {
    const d = x - t + k / 2;
    return x + ((1 / r - 1) * d * d) / (2 * k);
  }
  return x <= t - k / 2 ? x : t + (x - t) / r;
};

export const TransferCurve: React.FC<Props> = ({ threshold, ratio, knee, makeup, inputDb, enabled }) => {
  const pts: string[] = [];
  for (let x = LO; x <= 0; x += 1) pts.push(`${px(x)},${py(out(x, threshold, ratio, knee) + makeup)}`);
  const live = Math.max(LO, Math.min(0, inputDb));
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[220px]" role="img" aria-label="Kompresör eğrisi">
      {[-48, -36, -24, -12, 0].map((g) => (
        <g key={g}>
          <line x1={px(g)} x2={px(g)} y1={py(0)} y2={py(LO)} stroke="rgb(255 255 255 / 0.05)" />
          <line x1={px(LO)} x2={px(0)} y1={py(g)} y2={py(g)} stroke="rgb(255 255 255 / 0.05)" />
        </g>
      ))}
      <line x1={px(LO)} y1={py(LO)} x2={px(0)} y2={py(0)} stroke="rgb(255 255 255 / 0.14)" strokeDasharray="3 5" />
      <line x1={px(threshold)} x2={px(threshold)} y1={py(0)} y2={py(LO)} stroke="rgb(var(--ac-500) / 0.35)" strokeDasharray="2 4" />
      <polyline points={pts.join(" ")} fill="none" stroke={enabled ? "rgb(var(--ac-400))" : "rgb(var(--z-500))"} strokeWidth="2" strokeLinejoin="round" />
      {enabled && (
        <circle cx={px(live)} cy={py(out(live, threshold, ratio, knee) + makeup)} r="4" fill="rgb(var(--sage))" />
      )}
      <text x={px(LO)} y={S - 2} fontSize="10" fill="rgb(var(--z-500))">giriş</text>
      <text x="2" y="12" fontSize="10" fill="rgb(var(--z-500))">çıkış</text>
    </svg>
  );
};
