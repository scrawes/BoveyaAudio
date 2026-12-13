const FALLBACKS: Record<string, string> = {
  "--ac-500": "208 181 124",
  "--ac-400": "225 202 150",
  "--ac-300": "241 227 193",
  "--sage": "144 176 156",
  "--clip": "204 114 104",
  "--z-400": "154 151 144",
  "--z-500": "112 110 105",
};

const cache = new Map<string, string>();

const resolveVar = (varName: string): string => {
  const hit = cache.get(varName);
  if (hit) return hit;
  let val = FALLBACKS[varName] ?? "208 181 124";
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    if (raw) val = raw;
  } catch {
    // SSR / test fallback
  }
  cache.set(varName, val);
  return val;
};

export const themeColor = (varName: string, alpha = 1): string => {
  const [r, g, b] = resolveVar(varName).split(/\s+/);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const accent = (alpha = 1): string => themeColor("--ac-500", alpha);
