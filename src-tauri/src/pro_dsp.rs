//! Boveya Audio Pro'ya özel ses modülleri ve ek parametreler.
//! Bu modüller yalnızca `pro` özelliği ile derlenen uygulamada çalıştırılır.

use crate::dsp::BiquadFilter;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BandComp {
    pub threshold_db: f32,
    pub ratio: f32,
    pub gain_db: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MultibandConfig {
    pub enabled: bool,
    pub low_hz: f32,
    pub high_hz: f32,
    pub attack_ms: f32,
    pub release_ms: f32,
    pub low: BandComp,
    pub mid: BandComp,
    pub high: BandComp,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct WarmthConfig {
    pub enabled: bool,
    /// 0..1 doyma miktarı
    pub drive: f32,
    /// 0..1 işlenmiş sesin karışım oranı
    pub mix: f32,
    /// "soft", "tube", "tape" veya "hard"
    pub mode: String,
}

impl Default for WarmthConfig {
    fn default() -> Self {
        Self { enabled: false, drive: 0.35, mix: 0.5, mode: "soft".into() }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ReverbConfig {
    pub enabled: bool,
    /// 0..1 oda büyüklüğü
    pub room: f32,
    /// 0..1 yüksek frekans sönümü
    pub damping: f32,
    /// 0..1 efekt seviyesi
    pub mix: f32,
    /// Efektin başlamadan önceki gecikmesi (ms)
    pub pre_delay_ms: f32,
}

impl Default for ReverbConfig {
    fn default() -> Self {
        Self { enabled: false, room: 0.35, damping: 0.5, mix: 0.12, pre_delay_ms: 0.0 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ExciterConfig {
    pub enabled: bool,
    pub freq_hz: f32,
    /// 0..1 eklenen harmonik miktarı
    pub amount: f32,
}

impl Default for ExciterConfig {
    fn default() -> Self {
        Self { enabled: false, freq_hz: 3500.0, amount: 0.3 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct DelayConfig {
    pub enabled: bool,
    pub time_ms: f32,
    pub feedback: f32,
    pub tone_hz: f32,
    pub mix: f32,
}

impl Default for DelayConfig {
    fn default() -> Self {
        Self { enabled: false, time_ms: 180.0, feedback: 0.3, tone_hz: 4000.0, mix: 0.2 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProGate {
    /// Eşiğin altına inildikten sonra kapıyı açık tutma süresi
    pub hold_ms: f32,
    /// Kapı kapalıyken uygulanacak azaltma (−90 dB ve altı: tam sessizlik)
    pub range_db: f32,
}

impl Default for ProGate {
    fn default() -> Self {
        Self { hold_ms: 0.0, range_db: -90.0 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProComp {
    pub knee_db: f32,
    /// 0..1 işlenmiş sesin oranı (1: normal, daha düşük: paralel sıkıştırma)
    pub mix: f32,
}

impl Default for ProComp {
    fn default() -> Self {
        Self { knee_db: 6.0, mix: 1.0 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProDeEss {
    pub q: f32,
}

impl Default for ProDeEss {
    fn default() -> Self {
        Self { q: 1.5 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProLimiter {
    /// Limiter'ın tavanın hangi oranında devreye girmeye başlayacağı
    pub knee: f32,
}

impl Default for ProLimiter {
    fn default() -> Self {
        Self { knee: 0.7 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ProOut {
    /// Faz çevirme (polarite)
    pub invert: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ProConfig {
    pub multiband: MultibandConfig,
    pub warmth: WarmthConfig,
    pub reverb: ReverbConfig,
    pub exciter: ExciterConfig,
    pub delay: DelayConfig,
    pub gate: ProGate,
    pub comp: ProComp,
    pub de_esser: ProDeEss,
    pub limiter: ProLimiter,
    pub out: ProOut,
    /// Yeniden sıralanabilen modüllerin işlem sırası
    pub order: Vec<String>,
}

impl Default for ProConfig {
    fn default() -> Self {
        let band = |thr: f32| BandComp { threshold_db: thr, ratio: 2.5, gain_db: 0.0 };
        Self {
            multiband: MultibandConfig {
                enabled: false,
                low_hz: 250.0,
                high_hz: 3500.0,
                attack_ms: 8.0,
                release_ms: 120.0,
                low: band(-26.0),
                mid: band(-28.0),
                high: band(-32.0),
            },
            warmth: WarmthConfig::default(),
            reverb: ReverbConfig::default(),
            exciter: ExciterConfig::default(),
            delay: DelayConfig::default(),
            gate: ProGate::default(),
            comp: ProComp::default(),
            de_esser: ProDeEss::default(),
            limiter: ProLimiter::default(),
            out: ProOut::default(),
            order: DEFAULT_ORDER.iter().map(|s| s.to_string()).collect(),
        }
    }
}

/// Yeniden sıralanabilen işlem aşamaları
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stage {
    Gate,
    Eq,
    DeEsser,
    Comp,
    Multiband,
    Exciter,
    Warmth,
    Delay,
    Reverb,
}

pub const DEFAULT_ORDER: [&str; 9] =
    ["eq", "gate", "deesser", "comp", "multiband", "exciter", "warmth", "delay", "reverb"];

const ALL_STAGES: [Stage; 9] = [
    Stage::Eq,
    Stage::Gate,
    Stage::DeEsser,
    Stage::Comp,
    Stage::Multiband,
    Stage::Exciter,
    Stage::Warmth,
    Stage::Delay,
    Stage::Reverb,
];

fn stage_from_name(n: &str) -> Option<Stage> {
    DEFAULT_ORDER.iter().position(|d| *d == n).map(|i| ALL_STAGES[i])
}

/// Ayardaki sırayı doğrular: bilinmeyen adlar ve tekrarlar atılır, eksik aşamalar varsayılan sıraya göre sona eklenir.
pub fn parse_order(order: &[String]) -> ([Stage; 9], usize) {
    let mut out = [Stage::Gate; 9];
    let mut n = 0;
    let push = |st: Stage, out: &mut [Stage; 9], n: &mut usize| {
        if !out[..*n].contains(&st) {
            out[*n] = st;
            *n += 1;
        }
    };
    for name in order {
        if let Some(st) = stage_from_name(name) {
            push(st, &mut out, &mut n);
        }
    }
    for st in ALL_STAGES {
        push(st, &mut out, &mut n);
    }
    (out, n)
}

#[inline]
fn db_to_lin(db: f32) -> f32 {
    10.0_f32.powf(db / 20.0)
}

#[inline]
fn lin_to_db(lin: f32) -> f32 {
    20.0 * lin.max(1e-9).log10()
}

/// Linkwitz-Riley 4. derece (iki kademeli Butterworth) süzgeç
#[derive(Clone, Default)]
struct Lr4 {
    a: BiquadFilter,
    b: BiquadFilter,
}

impl Lr4 {
    fn lowpass(sr: f32, f: f32) -> Self {
        let mut s = Self::default();
        s.a.set_lowpass(sr, f, 0.7071);
        s.b.set_lowpass(sr, f, 0.7071);
        s
    }
    fn highpass(sr: f32, f: f32) -> Self {
        let mut s = Self::default();
        s.a.set_highpass(sr, f, 0.7071);
        s.b.set_highpass(sr, f, 0.7071);
        s
    }
    #[inline]
    fn process(&mut self, x: f32) -> f32 {
        self.b.process(self.a.process(x))
    }
}

struct Comb {
    buf: Vec<f32>,
    idx: usize,
    store: f32,
}

struct Allpass {
    buf: Vec<f32>,
    idx: usize,
}



/// Ekolayzer ekranı için canlı frekans analizörü: 1024 noktalık FFT, 64 logaritmik bant
const FFT_N: usize = 1024;
const FFT_STAGES: usize = 10; // log2(1024)
pub const ANALYZER_BANDS: usize = 64;

#[derive(Clone)]
pub struct Analyzer {
    ring: Vec<f32>,
    pos: usize,
    fresh: usize,
    win: Vec<f32>,
    re: Vec<f32>,
    im: Vec<f32>,
    bin_ranges: [(usize, usize); ANALYZER_BANDS],
    twiddles: [(f32, f32); FFT_STAGES],
    out: Vec<f32>,
}

impl Analyzer {
    pub fn new(sr: f32) -> Self {
        let win = (0..FFT_N)
            .map(|i| 0.5 - 0.5 * (2.0 * std::f32::consts::PI * i as f32 / FFT_N as f32).cos())
            .collect();
        let hz = sr / FFT_N as f32;
        let (lo, hi) = (20.0f32.ln(), (sr * 0.45).max(100.0).min(20000.0).ln());
        let mut bin_ranges = [(1usize, 2usize); ANALYZER_BANDS];
        for (b, slot) in bin_ranges.iter_mut().enumerate() {
            let f0 = (lo + (hi - lo) * b as f32 / ANALYZER_BANDS as f32).exp();
            let f1 = (lo + (hi - lo) * (b + 1) as f32 / ANALYZER_BANDS as f32).exp();
            let k0 = ((f0 / hz).floor() as usize).clamp(1, FFT_N / 2 - 1);
            let k1 = ((f1 / hz).ceil() as usize).clamp(k0 + 1, FFT_N / 2);
            *slot = (k0, k1);
        }
        let mut twiddles = [(1.0f32, 0.0f32); FFT_STAGES];
        for (s, slot) in twiddles.iter_mut().enumerate() {
            let len = 1usize << (s + 1);
            let ang = -2.0 * std::f32::consts::PI / len as f32;
            *slot = (ang.cos(), ang.sin());
        }
        Self {
            ring: vec![0.0; FFT_N],
            pos: 0,
            fresh: 0,
            win,
            re: vec![0.0; FFT_N],
            im: vec![0.0; FFT_N],
            bin_ranges,
            twiddles,
            out: vec![0.0; ANALYZER_BANDS],
        }
    }

    #[inline]
    pub fn push(&mut self, x: f32) {
        self.ring[self.pos] = x;
        self.pos = (self.pos + 1) % FFT_N;
        self.fresh += 1;
    }

    /// 0..1 arasında (−90 dB … −20 dB) bant seviyeleri; yeterli yeni örnek yoksa son sonucu döndürür
    pub fn bands(&mut self) -> Vec<f32> {
        if self.fresh >= 512 {
            self.fresh = 0;
            for i in 0..FFT_N {
                self.re[i] = self.ring[(self.pos + i) % FFT_N] * self.win[i];
                self.im[i] = 0.0;
            }
            fft_with_twiddles(&mut self.re, &mut self.im, &self.twiddles);
            let norm = FFT_N as f32 * 0.25;
            for (b, &(k0, k1)) in self.bin_ranges.iter().enumerate() {
                let mut peak_sq = 0.0f32;
                for k in k0..k1 {
                    let sq = self.re[k] * self.re[k] + self.im[k] * self.im[k];
                    if sq > peak_sq {
                        peak_sq = sq;
                    }
                }
                let db = 20.0 * (peak_sq.sqrt() / norm).max(1e-9).log10();
                let v = ((db + 90.0) / 70.0).clamp(0.0, 1.0);
                let o = &mut self.out[b];
                *o = if v > *o { *o + (v - *o) * 0.6 } else { *o + (v - *o) * 0.18 };
            }
        }
        self.out.clone()
    }
}

fn fft_with_twiddles(re: &mut [f32], im: &mut [f32], twiddles: &[(f32, f32)]) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    for (stage, &(wr, wi)) in twiddles.iter().enumerate() {
        let len = 1usize << (stage + 1);
        if len > n {
            break;
        }
        let half = len >> 1;
        for start in (0..n).step_by(len) {
            let (mut cr, mut ci) = (1.0f32, 0.0f32);
            for k in 0..half {
                let (a, b) = (start + k, start + k + half);
                let tr = re[b] * cr - im[b] * ci;
                let ti = re[b] * ci + im[b] * cr;
                re[b] = re[a] - tr;
                im[b] = im[a] - ti;
                re[a] += tr;
                im[a] += ti;
                let ncr = cr * wr - ci * wi;
                ci = cr * wi + ci * wr;
                cr = ncr;
            }
        }
    }
}

pub struct ProDsp {
    sr: f32,
    xo: (f32, f32),
    lp1: Lr4,
    hp1: Lr4,
    lp2: Lr4,
    hp2: Lr4,
    ap_lp2: Lr4,
    ap_hp2: Lr4,
    env: [f32; 3],
    band_gr: [f32; 3],
    att: f32,
    rel: f32,
    fb: f32,
    damp: f32,
    combs: Vec<Comb>,
    allpasses: Vec<Allpass>,
    pre_buf: Vec<f32>,
    pre_idx: usize,
    pre_len: usize,
    exc_hp: BiquadFilter,
    exc_freq: f32,
    dly_buf: Vec<f32>,
    dly_idx: usize,
    dly_len: usize,
    dly_lp: f32,
    dly_k: f32,
    wm_dc: f32,
    wm_lp: f32,
    pub analyzer: Analyzer,
}

impl ProDsp {
    pub fn new(sr: f32) -> Self {
        #[cfg(any(feature = "pro", test))]
        let (combs, allpasses, pre_buf, dly_buf) = {
            let scale = sr / 44100.0;
            let comb_len = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
            let ap_len = [556, 441, 341, 225];
            let combs = comb_len
                .iter()
                .map(|&n| Comb { buf: vec![0.0; ((n as f32 * scale) as usize).max(8)], idx: 0, store: 0.0 })
                .collect();
            let allpasses = ap_len
                .iter()
                .map(|&n| Allpass { buf: vec![0.0; ((n as f32 * scale) as usize).max(8)], idx: 0 })
                .collect();
            (
                combs,
                allpasses,
                vec![0.0; (sr * 0.25) as usize + 8],
                vec![0.0; (sr * 1.2) as usize + 8],
            )
        };
        #[cfg(not(any(feature = "pro", test)))]
        let (combs, allpasses, pre_buf, dly_buf) = (Vec::new(), Vec::new(), Vec::new(), Vec::new());

        #[cfg_attr(not(any(feature = "pro", test)), allow(unused_mut))]
        let mut p = Self {
            sr,
            xo: (0.0, 0.0),
            lp1: Lr4::default(),
            hp1: Lr4::default(),
            lp2: Lr4::default(),
            hp2: Lr4::default(),
            ap_lp2: Lr4::default(),
            ap_hp2: Lr4::default(),
            env: [0.0; 3],
            band_gr: [0.0; 3],
            att: 0.0,
            rel: 0.0,
            fb: 0.0,
            damp: 0.0,
            combs,
            allpasses,
            pre_buf,
            pre_idx: 0,
            pre_len: 0,
            exc_hp: BiquadFilter::default(),
            exc_freq: 0.0,
            dly_buf,
            dly_idx: 0,
            dly_len: 1,
            dly_lp: 0.0,
            dly_k: 0.5,
            wm_dc: 0.0,
            wm_lp: 0.0,
            analyzer: Analyzer::new(sr),
        };
        #[cfg(any(feature = "pro", test))]
        p.set_crossovers(250.0, 3500.0);
        p
    }

    fn set_crossovers(&mut self, low: f32, high: f32) {
        let low = low.clamp(80.0, 1500.0);
        let high = high.clamp(low * 2.0, self.sr * 0.4);
        self.xo = (low, high);
        // Süzgeç durumları korunur; yalnızca katsayılar yenilenir
        let fresh = |lp: &mut Lr4, f: f32, sr: f32, is_low: bool| {
            let n = if is_low { Lr4::lowpass(sr, f) } else { Lr4::highpass(sr, f) };
            lp.a.copy_coeffs(&n.a);
            lp.b.copy_coeffs(&n.b);
        };
        fresh(&mut self.lp1, low, self.sr, true);
        fresh(&mut self.hp1, low, self.sr, false);
        fresh(&mut self.lp2, high, self.sr, true);
        fresh(&mut self.hp2, high, self.sr, false);
        fresh(&mut self.ap_lp2, high, self.sr, true);
        fresh(&mut self.ap_hp2, high, self.sr, false);
    }

    /// Her ses bloğunun başında bir kez çağrılır: zaman sabitleri ve katsayılar burada hesaplanır
    pub fn prepare(&mut self, cfg: &ProConfig) {
        let m = &cfg.multiband;
        if m.enabled && (m.low_hz, m.high_hz) != self.xo {
            self.set_crossovers(m.low_hz, m.high_hz);
        }
        self.att = (-1.0 / (m.attack_ms.max(0.5) * 0.001 * self.sr)).exp();
        self.rel = (-1.0 / (m.release_ms.max(5.0) * 0.001 * self.sr)).exp();
        self.fb = 0.7 + 0.28 * cfg.reverb.room.clamp(0.0, 1.0);
        self.damp = 0.05 + 0.6 * cfg.reverb.damping.clamp(0.0, 1.0);
        self.pre_len = ((cfg.reverb.pre_delay_ms.clamp(0.0, 200.0) * 0.001 * self.sr) as usize).min(self.pre_buf.len().saturating_sub(1));
        if cfg.exciter.enabled && cfg.exciter.freq_hz != self.exc_freq {
            self.exc_freq = cfg.exciter.freq_hz;
            self.exc_hp.set_highpass(self.sr, cfg.exciter.freq_hz.clamp(1500.0, 9000.0), 0.707);
        }
        self.dly_len = ((cfg.delay.time_ms.clamp(20.0, 1000.0) * 0.001 * self.sr) as usize).min(self.dly_buf.len().saturating_sub(1)).max(1);
        let fc = cfg.delay.tone_hz.clamp(500.0, 12000.0);
        self.dly_k = 1.0 - (-2.0 * std::f32::consts::PI * fc / self.sr).exp();
    }

    /// Çok bantlı kompresörün son bloktaki bant başına en yüksek azaltması (dB); okununca sıfırlanır
    pub fn take_band_gr(&mut self) -> [f32; 3] {
        std::mem::take(&mut self.band_gr)
    }

    #[inline]
    pub fn stage_sample(&mut self, st: Stage, x: f32, cfg: &ProConfig) -> f32 {
        match st {
            Stage::Multiband if cfg.multiband.enabled => self.multiband(x, &cfg.multiband),
            Stage::Exciter if cfg.exciter.enabled => self.exciter(x, &cfg.exciter),
            Stage::Warmth if cfg.warmth.enabled => self.warmth(x, &cfg.warmth),
            Stage::Delay if cfg.delay.enabled => self.delay(x, &cfg.delay),
            Stage::Reverb if cfg.reverb.enabled => self.reverb(x, &cfg.reverb),
            _ => x,
        }
    }

    /// Tüm blok üzerinde, varsayılan sırayla çalıştırır (testler için)
    #[cfg(test)]
    pub fn process(&mut self, buffer: &mut [f32], cfg: &ProConfig) {
        self.prepare(cfg);
        let (order, n) = parse_order(&cfg.order);
        for x in buffer.iter_mut() {
            let mut s = *x;
            for st in order.iter().take(n) {
                s = self.stage_sample(*st, s, cfg);
            }
            *x = s;
        }
    }

    fn multiband(&mut self, x: f32, cfg: &MultibandConfig) -> f32 {
        let bands = [&cfg.low, &cfg.mid, &cfg.high];
        let low = self.lp1.process(x);
        let rest = self.hp1.process(x);
        let mid = self.lp2.process(rest);
        let high = self.hp2.process(rest);
        // Alt banda üst ayırma noktasının faz dönüşü uygulanır; toplam genlik düz kalır
        let low = self.ap_lp2.process(low) + self.ap_hp2.process(low);
        let sig = [low, mid, high];
        let mut sum = 0.0;
        for i in 0..3 {
            let lvl = sig[i].abs();
            let c = if lvl > self.env[i] { self.att } else { self.rel };
            self.env[i] = c * self.env[i] + (1.0 - c) * lvl;
            let over = lin_to_db(self.env[i]) - bands[i].threshold_db;
            let gr = if over > 0.0 { over * (1.0 - 1.0 / bands[i].ratio.max(1.0)) } else { 0.0 };
            if gr > self.band_gr[i] {
                self.band_gr[i] = gr;
            }
            sum += sig[i] * db_to_lin(bands[i].gain_db - gr);
        }
        sum
    }

    fn exciter(&mut self, x: f32, cfg: &ExciterConfig) -> f32 {
        let hp = self.exc_hp.process(x);
        // Yüksek bandın doyurulmuş hali yalnızca harmonik olarak eklenir
        let harmonics = (hp * 4.0).tanh() * 0.25 - hp * 0.25;
        x + harmonics * cfg.amount.clamp(0.0, 1.0) * 2.0
    }

    fn warmth(&mut self, x: f32, cfg: &WarmthConfig) -> f32 {
        let d = cfg.drive.clamp(0.0, 1.0);
        let pre = 1.0 + 3.0 * d;
        let mix = cfg.mix.clamp(0.0, 1.0);
        let wet = match cfg.mode.as_str() {
            "tube" => {
                // Asimetrik doyum: çift harmonikler eklenir, DC bileşen süzülür
                let y = (x * pre + 0.25 * d * x * x * pre).tanh() / pre;
                self.wm_dc += 0.0005 * (y - self.wm_dc);
                y - self.wm_dc
            }
            "tape" => {
                let y = (x * pre).tanh() / pre;
                // Teyp benzeri hafif yüksek frekans yumuşaması
                self.wm_lp += 0.65 * (y - self.wm_lp);
                self.wm_lp
            }
            "hard" => (x * pre * 1.5).clamp(-0.8, 0.8) / (pre * 1.5),
            _ => (x * pre).tanh() / pre,
        };
        x * (1.0 - mix) + wet * mix
    }

    fn delay(&mut self, x: f32, cfg: &DelayConfig) -> f32 {
        let n = self.dly_buf.len();
        let read = (self.dly_idx + n - self.dly_len) % n;
        let delayed = self.dly_buf[read];
        self.dly_lp += self.dly_k * (delayed - self.dly_lp);
        let fb = cfg.feedback.clamp(0.0, 0.9);
        let w = x + self.dly_lp * fb;
        self.dly_buf[self.dly_idx] = if w.is_finite() { w } else { 0.0 };
        self.dly_idx = (self.dly_idx + 1) % n;
        x + delayed * cfg.mix.clamp(0.0, 1.0)
    }

    fn reverb(&mut self, x: f32, cfg: &ReverbConfig) -> f32 {
        let mix = cfg.mix.clamp(0.0, 1.0);
        let pn = self.pre_buf.len();
        self.pre_buf[self.pre_idx] = x;
        let delayed = self.pre_buf[(self.pre_idx + pn - self.pre_len) % pn];
        self.pre_idx = (self.pre_idx + 1) % pn;
        let input = delayed * 0.015;
        let mut wet = 0.0;
        for c in self.combs.iter_mut() {
            let out = c.buf[c.idx];
            c.store = out * (1.0 - self.damp) + c.store * self.damp;
            c.buf[c.idx] = input + c.store * self.fb;
            c.idx = (c.idx + 1) % c.buf.len();
            wet += out;
        }
        for a in self.allpasses.iter_mut() {
            let buf_out = a.buf[a.idx];
            let out = -wet + buf_out;
            a.buf[a.idx] = wet + buf_out * 0.5;
            a.idx = (a.idx + 1) % a.buf.len();
            wet = out;
        }
        let wet = if wet.is_finite() { wet * 3.0 } else { 0.0 };
        x * (1.0 - mix * 0.5) + wet * mix
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    const SR: f32 = 48000.0;

    fn sine(freq: f32, amp: f32, n: usize) -> Vec<f32> {
        (0..n).map(|i| amp * (2.0 * PI * freq * i as f32 / SR).sin()).collect()
    }

    fn rms(v: &[f32]) -> f32 {
        (v.iter().map(|x| x * x).sum::<f32>() / v.len() as f32).sqrt()
    }

    fn mb_cfg() -> ProConfig {
        let mut c = ProConfig::default();
        c.multiband.enabled = true;
        for b in [&mut c.multiband.low, &mut c.multiband.mid, &mut c.multiband.high] {
            b.threshold_db = 0.0;
            b.ratio = 1.0;
            b.gain_db = 0.0;
        }
        c
    }

    #[test]
    fn multiband_is_flat_when_not_compressing() {
        let cfg = mb_cfg();
        for f in [60.0, 150.0, 250.0, 800.0, 3500.0, 6000.0, 10000.0] {
            let mut p = ProDsp::new(SR);
            let mut x = sine(f, 0.2, 48000);
            p.process(&mut x, &cfg);
            let db = 20.0 * (rms(&x[24000..]) / rms(&sine(f, 0.2, 24000))).log10();
            assert!(db.abs() < 0.8, "{f} Hz: {db} dB sapma");
        }
    }

    #[test]
    fn multiband_compresses_only_the_loud_band() {
        let mut cfg = mb_cfg();
        cfg.multiband.low.threshold_db = -40.0;
        cfg.multiband.low.ratio = 8.0;
        let mut p = ProDsp::new(SR);
        let mut low = sine(100.0, 0.3, 48000);
        p.process(&mut low, &cfg);
        let low_db = 20.0 * (rms(&low[24000..]) / rms(&sine(100.0, 0.3, 24000))).log10();
        assert!(low_db < -6.0, "alt bant kısılmadı: {low_db} dB");

        let mut p = ProDsp::new(SR);
        let mut mid = sine(1000.0, 0.3, 48000);
        p.process(&mut mid, &cfg);
        let mid_db = 20.0 * (rms(&mid[24000..]) / rms(&sine(1000.0, 0.3, 24000))).log10();
        assert!(mid_db.abs() < 0.8, "orta bant etkilendi: {mid_db} dB");
    }

    #[test]
    fn reverb_has_decaying_tail() {
        let mut cfg = ProConfig::default();
        cfg.reverb.enabled = true;
        cfg.reverb.mix = 0.5;
        let mut p = ProDsp::new(SR);
        let mut x = vec![0.0; 48000];
        x[0] = 1.0;
        p.process(&mut x, &cfg);
        assert!(x.iter().all(|v| v.is_finite()));
        let early = rms(&x[2000..6000]);
        let late = rms(&x[40000..44000]);
        assert!(early > 1e-5, "kuyruk yok");
        assert!(late < early, "kuyruk sönmüyor");
    }

    #[test]
    fn warmth_mix_zero_is_identity_and_bounded() {
        let mut cfg = ProConfig::default();
        cfg.warmth.enabled = true;
        cfg.warmth.mix = 0.0;
        let mut p = ProDsp::new(SR);
        let src = sine(440.0, 0.5, 4800);
        let mut x = src.clone();
        p.process(&mut x, &cfg);
        assert_eq!(x, src);

        cfg.warmth.mix = 1.0;
        cfg.warmth.drive = 1.0;
        let mut x = sine(440.0, 1.0, 4800);
        p.process(&mut x, &cfg);
        assert!(x.iter().all(|v| v.abs() <= 1.0 && v.is_finite()));
    }

    #[cfg(feature = "pro")]
    #[test]
    fn full_chain_with_pro_modules_stays_under_ceiling() {
        let mut cfg = crate::dsp::DspConfig::default();
        cfg.pro.multiband.enabled = true;
        cfg.pro.warmth.enabled = true;
        cfg.pro.reverb.enabled = true;
        cfg.pro.reverb.mix = 0.4;
        let ceiling = 10.0_f32.powf(cfg.limiter.ceiling_db / 20.0);
        let mut p = crate::dsp::DspProcessor::new(SR);
        for _ in 0..200 {
            let mut x = sine(300.0, 0.8, 480);
            p.process_buffer(&mut x, &cfg);
            assert!(x.iter().all(|v| v.is_finite() && v.abs() <= ceiling + 1e-4));
        }
    }

    #[test]
    fn order_parsing_drops_unknown_and_appends_missing() {
        let (o, n) = parse_order(&["reverb".into(), "bogus".into(), "gate".into(), "reverb".into()]);
        assert_eq!(n, 9);
        assert_eq!(o[0], Stage::Reverb);
        assert_eq!(o[1], Stage::Gate);
        assert_eq!(o[..n].iter().filter(|s| **s == Stage::Eq).count(), 1);
    }

    #[test]
    fn delay_exciter_and_warmth_modes_stay_finite() {
        let mut cfg = ProConfig::default();
        cfg.delay.enabled = true;
        cfg.delay.feedback = 0.9;
        cfg.exciter.enabled = true;
        cfg.exciter.amount = 1.0;
        cfg.warmth.enabled = true;
        cfg.warmth.drive = 1.0;
        for mode in ["soft", "tube", "tape", "hard"] {
            cfg.warmth.mode = mode.into();
            let mut p = ProDsp::new(SR);
            let mut x = sine(500.0, 0.9, 96000);
            p.process(&mut x, &cfg);
            assert!(x.iter().all(|v| v.is_finite() && v.abs() < 4.0), "{mode}");
        }
    }

    #[test]
    fn delay_echo_arrives_after_set_time() {
        let mut cfg = ProConfig::default();
        cfg.delay.enabled = true;
        cfg.delay.time_ms = 100.0;
        cfg.delay.mix = 1.0;
        cfg.delay.feedback = 0.0;
        let mut p = ProDsp::new(SR);
        let mut x = vec![0.0; 9600];
        x[0] = 1.0;
        p.process(&mut x, &cfg);
        let peak = x[100..].iter().enumerate().fold((0, 0.0_f32), |a, (i, v)| if v.abs() > a.1 { (i + 100, v.abs()) } else { a });
        assert!((peak.0 as i32 - 4800).abs() <= 2, "yankı {} örnekte", peak.0);
    }

    #[cfg(feature = "pro")]
    #[test]
    fn gate_range_keeps_floor_and_hold_delays_closing() {
        use crate::dsp::{DspConfig, DspProcessor};
        let mut cfg = DspConfig::default();
        cfg.noise.enabled = false;
        cfg.compressor.enabled = false;
        cfg.eq.enabled = false;
        cfg.de_esser.enabled = false;
        cfg.hpf.enabled = false;
        cfg.input_gain_db = 0.0;
        cfg.output_gain_db = 0.0;
        cfg.gate.threshold_db = -30.0;
        cfg.gate.release_ms = 5.0;
        let quiet = |amp: f32| sine(300.0, amp, 480);
        let tail_rms = |cfg: &DspConfig| {
            let mut p = DspProcessor::new(SR);
            for _ in 0..30 {
                let mut x = quiet(0.5);
                p.process_buffer(&mut x, cfg);
            }
            let mut last = 0.0;
            for _ in 0..40 {
                let mut x = quiet(0.004);
                p.process_buffer(&mut x, cfg);
                last = rms(&x);
            }
            last
        };
        let closed = tail_rms(&cfg);
        cfg.pro.gate.range_db = -12.0;
        let floored = tail_rms(&cfg);
        assert!(floored > closed * 10.0, "range etkisiz: {closed} / {floored}");
        cfg.pro.gate.range_db = -90.0;
        cfg.pro.gate.hold_ms = 2000.0;
        let held = tail_rms(&cfg);
        assert!(held > closed * 10.0, "hold etkisiz: {closed} / {held}");
    }

    #[cfg(feature = "pro")]
    #[test]
    fn parallel_compression_keeps_more_level_than_full() {
        use crate::dsp::{DspConfig, DspProcessor};
        let mut cfg = DspConfig::default();
        cfg.noise.enabled = false;
        cfg.gate.enabled = false;
        cfg.eq.enabled = false;
        cfg.de_esser.enabled = false;
        cfg.limiter.enabled = false;
        cfg.compressor.threshold_db = -40.0;
        cfg.compressor.ratio = 10.0;
        cfg.compressor.makeup_db = 0.0;
        let level = |cfg: &DspConfig| {
            let mut p = DspProcessor::new(SR);
            let mut last = 0.0;
            for _ in 0..60 {
                let mut x = sine(800.0, 0.3, 480);
                p.process_buffer(&mut x, cfg);
                last = rms(&x);
            }
            last
        };
        let full = level(&cfg);
        cfg.pro.comp.mix = 0.5;
        let par = level(&cfg);
        assert!(par > full * 1.5, "paralel karışım etkisiz: {full} / {par}");
    }

    #[cfg(feature = "pro")]
    #[test]
    fn notch_band_removes_its_frequency_and_disabled_band_is_skipped() {
        use crate::dsp::{DspConfig, DspProcessor, EqBand};
        let mut cfg = DspConfig::default();
        cfg.noise.enabled = false;
        cfg.gate.enabled = false;
        cfg.de_esser.enabled = false;
        cfg.compressor.enabled = false;
        cfg.limiter.enabled = false;
        cfg.hpf.enabled = false;
        cfg.input_gain_db = 0.0;
        cfg.output_gain_db = 0.0;
        cfg.eq.bands = vec![EqBand { id: "n".into(), label: "N".into(), freq: 1000.0, gain_db: 0.0, q: 8.0, band_type: "notch".into(), enabled: true }];
        let level = |cfg: &DspConfig| {
            let mut p = DspProcessor::new(SR);
            p.sync_filters(cfg);
            let mut last = 0.0;
            for _ in 0..60 {
                let mut x = sine(1000.0, 0.3, 480);
                p.process_buffer(&mut x, cfg);
                last = rms(&x);
            }
            last
        };
        assert!(level(&cfg) < 0.02);
        cfg.eq.bands[0].enabled = false;
        assert!(level(&cfg) > 0.18);
    }

    #[test]
    fn analyzer_finds_tone() {
        let sr = 48000.0;
        let mut a = Analyzer::new(sr);
        for i in 0..4096 {
            a.push(0.5 * (2.0 * std::f32::consts::PI * 1000.0 * i as f32 / sr).sin());
        }
        let mut b = a.bands();
        for _ in 0..4 {
            for i in 0..512 {
                a.push(0.5 * (2.0 * std::f32::consts::PI * 1000.0 * i as f32 / sr).sin());
            }
            b = a.bands();
        }
        let (mx, _) = b.iter().enumerate().fold((0, 0.0f32), |m, (i, v)| if *v > m.1 { (i, *v) } else { m });
        let f = (20.0f32.ln() + ((sr * 0.45).min(20000.0).ln() - 20.0f32.ln()) * (mx as f32 + 0.5) / ANALYZER_BANDS as f32).exp();
        assert!((f / 1000.0).log2().abs() < 0.2, "tepe {f} Hz");
        assert!(b[mx] > 0.6);
    }
}
