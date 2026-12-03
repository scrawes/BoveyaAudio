// Pro stüdyo arayüzünün modül ve parametre tanımları.
// Yeni bir ayar eklemek için ilgili modülün `params` listesine bir satır eklemek yeterlidir.

export interface Param {
  label: string;
  path: string;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  /** Kaydırıcının yanında görünen kısa açıklama */
  hint?: string;
}

export interface ModuleDef {
  id: string;
  /** Sıra değiştirilebilen modüllerde motorun kullandığı aşama adı */
  stage?: string;
  title: string;
  short: string;
  desc: string;
  enabledPath?: string;
  movable?: boolean;
  params?: Param[];
}

const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const db0 = (v: number) => `${Math.round(v)} dB`;
const hz = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} kHz` : `${Math.round(v)} Hz`);
const ms = (v: number) => `${Math.round(v)} ms`;
const pct = (v: number) => `%${Math.round(v * 100)}`;
const ratio = (v: number) => `${v.toFixed(1)}:1`;

export const MODULES: Record<string, ModuleDef> = {
  noise: {
    id: "noise", title: "AI Gürültü Engelleme", short: "Konuşmayı gürültüden ayırır",
    desc: "Sinir ağı tabanlı model konuşmayı klavye, fan ve oda gürültüsünden ayırır. Zincirin en başında çalışır.",
    enabledPath: "noise.enabled",
    params: [{ label: "Bastırma gücü", path: "noise.strength", min: 0, max: 1, step: 0.01, fmt: pct, hint: "Yüksek değer daha fazla gürültü keser ama sesi inceltebilir." }],
  },
  hpf: {
    id: "hpf", title: "High-Pass Filtre", short: "Düşük frekanslı uğultuyu keser",
    desc: "Belirlenen frekansın altını keser. Masa titreşimi, nefes ve rüzgâr patlamalarını temizler.",
    enabledPath: "hpf.enabled",
    params: [{ label: "Kesim frekansı", path: "hpf.cutoffHz", min: 20, max: 400, step: 1, fmt: hz }],
  },
  gate: {
    id: "gate", stage: "gate", title: "Noise Gate", short: "Konuşmadığınızda sessize alır", movable: true,
    desc: "Ses eşiğin altına inince çıkışı kısar. Hold süresi kapının hemen kapanmasını engeller, Range ise tam sessizlik yerine hafif bir taban seviye bırakır.",
    enabledPath: "gate.enabled",
    params: [
      { label: "Eşik", path: "gate.thresholdDb", min: -80, max: -10, step: 1, fmt: db0 },
      { label: "Attack", path: "gate.attackMs", min: 0.5, max: 100, step: 0.5, fmt: ms },
      { label: "Hold", path: "pro.gate.holdMs", min: 0, max: 1000, step: 5, fmt: ms, hint: "Eşik altına inildikten sonra kapının açık kalma süresi." },
      { label: "Release", path: "gate.releaseMs", min: 10, max: 800, step: 5, fmt: ms },
      { label: "Range", path: "pro.gate.rangeDb", min: -90, max: -6, step: 1, fmt: (v) => (v <= -90 ? "Tam kapalı" : db0(v)), hint: "Kapı kapalıyken uygulanan azaltma miktarı." },
    ],
  },
  eq: {
    id: "eq", stage: "eq", title: "Ekolayzer", short: "Parametrik, 10 banda kadar", movable: true,
    desc: "Her band için frekans, kazanç, Q ve tür seçilebilir. Noktaları sürükleyerek ayarlayın; fare tekerleği Q değerini değiştirir.",
    enabledPath: "eq.enabled",
  },
  deesser: {
    id: "deesser", stage: "deesser", title: "De-Esser", short: "\"S\" ve \"ş\" keskinliğini azaltır", movable: true,
    desc: "Yalnızca seçilen frekans bandındaki ani yükselmeleri kısar; sesin geri kalanına dokunmaz.",
    enabledPath: "deEsser.enabled",
    params: [
      { label: "Frekans", path: "deEsser.freqHz", min: 3000, max: 10000, step: 100, fmt: hz },
      { label: "Eşik", path: "deEsser.thresholdDb", min: -60, max: -10, step: 1, fmt: db0 },
      { label: "Maks. azaltma", path: "deEsser.maxReductionDb", min: 0, max: 18, step: 0.5, fmt: db },
      { label: "Bant genişliği (Q)", path: "pro.deEsser.q", min: 0.5, max: 4, step: 0.1, fmt: (v) => v.toFixed(1), hint: "Düşük Q daha geniş bir bölgeyi işler." },
    ],
  },
  comp: {
    id: "comp", stage: "comp", title: "Kompresör", short: "Ses seviyesini dengeler", movable: true,
    desc: "Yüksek ve alçak sesler arasındaki farkı daraltır. Mix değeri 100'ün altındaysa paralel sıkıştırma uygulanır: doğal dinamikler korunur, ses yine de dolgunlaşır.",
    enabledPath: "compressor.enabled",
    params: [
      { label: "Eşik", path: "compressor.thresholdDb", min: -50, max: 0, step: 0.5, fmt: db },
      { label: "Oran", path: "compressor.ratio", min: 1, max: 20, step: 0.1, fmt: ratio },
      { label: "Attack", path: "compressor.attackMs", min: 0.5, max: 100, step: 0.5, fmt: ms },
      { label: "Release", path: "compressor.releaseMs", min: 10, max: 800, step: 5, fmt: ms },
      { label: "Makeup", path: "compressor.makeupDb", min: 0, max: 24, step: 0.5, fmt: db },
      { label: "Knee", path: "pro.comp.kneeDb", min: 0, max: 24, step: 0.5, fmt: db, hint: "Sıkıştırmanın eşikte ne kadar yumuşak başladığı." },
      { label: "Mix", path: "pro.comp.mix", min: 0, max: 1, step: 0.01, fmt: pct, hint: "%100 normal, daha düşük değer paralel sıkıştırma." },
    ],
  },
  multiband: {
    id: "multiband", stage: "multiband", title: "Çok Bantlı Kompresör", short: "Alt, orta ve üst bandı ayrı işler", movable: true,
    desc: "Sesi üç frekans bandına ayırır ve her bandı kendi eşiği, oranı ve kazancıyla işler. Bantlar sonra yeniden birleştirilir.",
    enabledPath: "pro.multiband.enabled",
    params: [
      { label: "Alt kesişim", path: "pro.multiband.lowHz", min: 100, max: 800, step: 10, fmt: hz },
      { label: "Üst kesişim", path: "pro.multiband.highHz", min: 2000, max: 8000, step: 100, fmt: hz },
      { label: "Attack", path: "pro.multiband.attackMs", min: 1, max: 60, step: 1, fmt: ms },
      { label: "Release", path: "pro.multiband.releaseMs", min: 20, max: 400, step: 5, fmt: ms },
    ],
  },
  exciter: {
    id: "exciter", stage: "exciter", title: "Exciter", short: "Üst frekanslara parlaklık katar", movable: true,
    desc: "Seçilen frekansın üstündeki bölgeden harmonikler üretir ve sese ekler. Boğuk duyulan mikrofonlarda netlik sağlar.",
    enabledPath: "pro.exciter.enabled",
    params: [
      { label: "Başlangıç frekansı", path: "pro.exciter.freqHz", min: 1500, max: 9000, step: 100, fmt: hz },
      { label: "Miktar", path: "pro.exciter.amount", min: 0, max: 1, step: 0.01, fmt: pct },
    ],
  },
  warmth: {
    id: "warmth", stage: "warmth", title: "Sıcaklık", short: "Doyumla dolgunluk katar", movable: true,
    desc: "Sese hafif doyum (saturation) uygular. Dört mod farklı karakterler verir.",
    enabledPath: "pro.warmth.enabled",
    params: [
      { label: "Doyum", path: "pro.warmth.drive", min: 0, max: 1, step: 0.01, fmt: pct },
      { label: "Karışım", path: "pro.warmth.mix", min: 0, max: 1, step: 0.01, fmt: pct },
    ],
  },
  delay: {
    id: "delay", stage: "delay", title: "Eko", short: "Tekrarlayan yankı", movable: true,
    desc: "Sesi belirlenen süre sonra tekrarlar. Tone değeri her tekrarın parlaklığını düşürerek daha doğal bir yankı verir.",
    enabledPath: "pro.delay.enabled",
    params: [
      { label: "Süre", path: "pro.delay.timeMs", min: 20, max: 1000, step: 5, fmt: ms },
      { label: "Feedback", path: "pro.delay.feedback", min: 0, max: 0.9, step: 0.01, fmt: pct },
      { label: "Tone", path: "pro.delay.toneHz", min: 500, max: 12000, step: 100, fmt: hz },
      { label: "Seviye", path: "pro.delay.mix", min: 0, max: 1, step: 0.01, fmt: pct },
    ],
  },
  reverb: {
    id: "reverb", stage: "reverb", title: "Oda Efekti", short: "Doğal oda yankısı ekler", movable: true,
    desc: "Sese kısa bir oda yankısı ekler. Pre-delay, yankının başlamadan önceki bekleme süresidir; konuşma netliğini korur.",
    enabledPath: "pro.reverb.enabled",
    params: [
      { label: "Oda", path: "pro.reverb.room", min: 0, max: 1, step: 0.01, fmt: pct },
      { label: "Sönüm", path: "pro.reverb.damping", min: 0, max: 1, step: 0.01, fmt: pct },
      { label: "Pre-delay", path: "pro.reverb.preDelayMs", min: 0, max: 200, step: 1, fmt: ms },
      { label: "Seviye", path: "pro.reverb.mix", min: 0, max: 0.6, step: 0.01, fmt: pct },
    ],
  },
  limiter: {
    id: "limiter", title: "Limiter", short: "Çıkış tavanını korur",
    desc: "Çıkışın belirlenen tavanı aşmasını engeller. Knee, limiter'ın tavanın hangi oranında devreye girmeye başlayacağını belirler.",
    enabledPath: "limiter.enabled",
    params: [
      { label: "Tavan", path: "limiter.ceilingDb", min: -12, max: 0, step: 0.1, fmt: db },
      { label: "Knee", path: "pro.limiter.knee", min: 0.3, max: 0.95, step: 0.01, fmt: pct },
    ],
  },
  output: {
    id: "output", title: "Çıkış", short: "Seviye, faz, sessize alma",
    desc: "Son çıkış seviyesi ve polarite ayarları.",
    params: [
      { label: "Master Out", path: "outputGainDb", min: -18, max: 18, step: 0.5, fmt: db },
    ],
  },
};

export const FIXED_TOP = ["noise", "hpf"];
export const FIXED_BOTTOM = ["limiter", "output"];
export const MOVABLE = ["gate", "eq", "deesser", "comp", "multiband", "exciter", "warmth", "delay", "reverb"];

const stageToId = (stage: string) => (stage === "comp" ? "comp" : stage);

/** Kayıtlı sırayı doğrular; bilinmeyenleri atar, eksikleri sona ekler */
export const fullOrder = (order: string[] | undefined): string[] => {
  const out: string[] = [];
  for (const n of order ?? []) if (MOVABLE.includes(stageToId(n)) && !out.includes(n)) out.push(n);
  for (const n of MOVABLE) if (!out.includes(n)) out.push(n);
  return out;
};
