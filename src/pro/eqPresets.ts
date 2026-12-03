import { EqBand } from "../types/dsp";

type T = EqBand["type"];
const b = (label: string, freq: number, gainDb: number, q = 1, type: T = "peaking"): Omit<EqBand, "id"> => ({ label, freq, gainDb, q, type, enabled: true });

export interface EqPreset {
  id: string;
  name: string;
  desc: string;
  group: "Konuşma" | "Düzeltme" | "Karakter";
  bands: Omit<EqBand, "id">[];
}

export const EQ_FLAT: EqPreset = { id: "flat", name: "Düz", desc: "Tüm bantlar sıfır, ses olduğu gibi geçer.", group: "Konuşma", bands: [b("Low", 100, 0, 0.7, "lowshelf"), b("Mid", 1000, 0, 1), b("High", 8000, 0, 0.7, "highshelf")] };

export const EQ_PRESETS: EqPreset[] = [
  { id: "reference", name: "Referans konuşma", desc: "Ses mühendisliği kaynaklarındaki ortak başlangıç noktası: 80 Hz kesim, 250 Hz sıcaklık, 500 Hz çamur kesimi, 4 kHz sunum, hafif hava.", group: "Konuşma",
    bands: [b("Kesim", 80, 0, 0.7, "highpass"), b("Sıcaklık", 250, 2, 0.9), b("Çamur", 500, -1.5, 1.2), b("Burun", 1000, -1, 2.0), b("Netlik", 1500, 1, 0.9), b("Sunum", 4000, 2, 1.0), b("Hava", 10000, 1.5, 0.7, "highshelf")] },
  { id: "deepmale", name: "Derin erkek ses", desc: "Çok kalın seslerde kesimi 60 Hz'e indirir, boğukluğu alır.", group: "Konuşma",
    bands: [b("Kesim", 60, 0, 0.7, "highpass"), b("Çamur", 300, -2.5, 1.2), b("Netlik", 3000, 2.5, 1.0), b("Hava", 10000, 1.5, 0.7, "highshelf")] },
  { id: "clarity", name: "Ses netliği", desc: "Konuşmayı öne çıkarır, çamurluğu alır.", group: "Konuşma",
    bands: [b("Low", 90, 0, 0.7, "highpass"), b("Çamur", 250, -3, 1.3), b("Gövde", 700, 0.8, 0.9), b("Netlik", 3500, 3, 1.1), b("Hava", 11000, 2, 0.7, "highshelf")] },
  { id: "broadcast", name: "Yayın sesi", desc: "Radyo gibi dolgun, yakın ve cilalı.", group: "Konuşma",
    bands: [b("Low", 80, 0, 0.7, "highpass"), b("Dolgunluk", 150, 3, 0.8, "lowshelf"), b("Kutu", 400, -2.5, 1.4), b("Sunum", 3200, 2.5, 1.0), b("Parlaklık", 9500, 2.5, 0.7, "highshelf")] },
  { id: "podcast", name: "Podcast sıcak", desc: "Uzun dinlemede yormayan, yumuşak ton.", group: "Konuşma",
    bands: [b("Low", 75, 0, 0.7, "highpass"), b("Sıcaklık", 200, 2.5, 0.9), b("Çamur", 380, -2, 1.5), b("Netlik", 3000, 1.8, 1.0), b("Tiz yumuşat", 7500, -2.5, 1.2), b("Hava", 12000, 1, 0.7, "highshelf")] },
  { id: "male", name: "Erkek ses", desc: "Kalın sesi dengeler, anlaşılırlığı artırır.", group: "Konuşma",
    bands: [b("Low", 80, 0, 0.7, "highpass"), b("Gümbürtü", 140, -2, 1.0), b("Çamur", 320, -3, 1.4), b("Netlik", 2800, 3, 1.1), b("Hava", 10500, 2, 0.7, "highshelf")] },
  { id: "female", name: "Kadın ses", desc: "İnce sesi doldurur, tizi törpüler.", group: "Konuşma",
    bands: [b("Low", 110, 0, 0.7, "highpass"), b("Gövde", 220, 2, 0.9), b("Burun", 1000, -1.5, 1.4), b("Netlik", 3800, 2, 1.0), b("Sertlik", 6800, -2, 1.5), b("Hava", 12000, 1.5, 0.7, "highshelf")] },
  { id: "studio", name: "Stüdyo vokal", desc: "Parlak, geniş ve profesyonel.", group: "Konuşma",
    bands: [b("Low", 70, 0, 0.7, "highpass"), b("Çamur", 280, -2.5, 1.3), b("Gövde", 120, 1.5, 0.8), b("Sunum", 4500, 2.8, 0.9), b("Hava", 13000, 3.5, 0.6, "highshelf")] },
  { id: "game", name: "Oyun ve Discord", desc: "Gürültülü ortamda net anlaşılma.", group: "Konuşma",
    bands: [b("Low", 120, 0, 0.7, "highpass"), b("Çamur", 300, -3, 1.2), b("Netlik", 2500, 3.5, 1.0), b("Sertlik", 5500, 1.5, 1.2), b("Tiz kes", 14000, 0, 0.7, "lowpass")] },

  { id: "dull", name: "Boğuk mikrofonu aç", desc: "Kapalı ve içeride duyulan sesi açar.", group: "Düzeltme",
    bands: [b("Low", 90, 0, 0.7, "highpass"), b("Kutu", 450, -3, 1.2), b("Netlik", 3200, 4, 1.0), b("Hava", 8500, 4, 0.7, "highshelf")] },
  { id: "harsh", name: "Cızırtılı sesi yumuşat", desc: "Tiz ve keskin mikrofonları sakinleştirir.", group: "Düzeltme",
    bands: [b("Sertlik", 3800, -3, 1.4), b("Sızlama", 6500, -3.5, 1.6), b("Hava", 11000, -3, 0.7, "highshelf"), b("Gövde", 200, 1.5, 0.9)] },
  { id: "boxy", name: "Kutu sesi temizle", desc: "Küçük odadan gelen \"içeride\" sesini azaltır.", group: "Düzeltme",
    bands: [b("Low", 80, 0, 0.7, "highpass"), b("Kutu 1", 300, -4, 1.6), b("Kutu 2", 520, -3, 2.0), b("Netlik", 3400, 1.5, 1.0)] },
  { id: "nasal", name: "Burun sesini azalt", desc: "1 kHz çevresindeki genizden gelen tonu kısar.", group: "Düzeltme",
    bands: [b("Burun", 1050, -4, 2.0), b("Burun 2", 1700, -2, 2.0), b("Gövde", 200, 1.5, 0.9), b("Netlik", 3600, 1.5, 1.0)] },
  { id: "plosive", name: "Nefes ve patlama", desc: "P ve B patlamalarını, nefes uğultusunu keser.", group: "Düzeltme",
    bands: [b("Kesim", 110, 0, 0.8, "highpass"), b("Patlama", 160, -3, 1.2), b("Çamur", 300, -1.5, 1.2)] },
  { id: "hum", name: "Elektrik uğultusu", desc: "50 ve 100 Hz uğultuyu ve harmoniklerini temizler.", group: "Düzeltme",
    bands: [b("50 Hz", 50, 0, 18, "notch"), b("100 Hz", 100, 0, 18, "notch"), b("150 Hz", 150, 0, 18, "notch"), b("200 Hz", 200, 0, 18, "notch"), b("Kesim", 70, 0, 0.7, "highpass")] },

  { id: "bass", name: "Derin bas", desc: "Alt frekansları şişirir, sesi kalınlaştırır.", group: "Karakter",
    bands: [b("Alt", 90, 5, 0.7, "lowshelf"), b("Gövde", 180, 2, 0.9), b("Çamur", 380, -2, 1.3), b("Netlik", 3200, 1.5, 1.0)] },
  { id: "air", name: "Parlak ve havadar", desc: "Tizi açar, canlı ve açık bir ses verir.", group: "Karakter",
    bands: [b("Low", 80, 0, 0.7, "highpass"), b("Sunum", 5000, 2.5, 0.9), b("Hava", 10000, 5, 0.7, "highshelf")] },
  { id: "phone", name: "Telefon", desc: "Dar bantlı, telefon hattı efekti.", group: "Karakter",
    bands: [b("Alt kes", 400, 0, 0.9, "highpass"), b("Orta", 1600, 4, 0.8), b("Üst kes", 3400, 0, 0.9, "lowpass")] },
  { id: "radio", name: "Eski radyo", desc: "Dar ve nostaljik, orta bantlı ton.", group: "Karakter",
    bands: [b("Alt kes", 250, 0, 1.0, "highpass"), b("Orta", 1100, 5, 1.0), b("Üst kes", 5000, 0, 1.0, "lowpass")] },
];
