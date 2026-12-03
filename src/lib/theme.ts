// Kanvas çizimleri için geçerli vurgu rengini CSS değişkeninden okur
export const accent = (alpha = 1): string => {
  let v = "249 115 22";
  try {
    v = getComputedStyle(document.documentElement).getPropertyValue("--ac-500").trim() || v;
  } catch {}
  const [r, g, b] = v.split(/\s+/);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
