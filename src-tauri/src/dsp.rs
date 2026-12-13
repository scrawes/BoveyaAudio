use serde::{Deserialize, Serialize};
use crate::denoise::Denoiser;
use crate::pro_dsp::{parse_order, Stage};
use std::f32::consts::PI;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EqBand {
    pub id: String,
    pub label: String,
    pub freq: f32,
    pub gain_db: f32,
    pub q: f32,
    #[serde(rename = "type")]
    pub band_type: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HpfConfig {
    pub enabled: bool,
    pub cutoff_hz: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateConfig {
    pub enabled: bool,
    pub threshold_db: f32,
    pub attack_ms: f32,
    pub release_ms: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EqConfig {
    pub enabled: bool,
    pub bands: Vec<EqBand>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompressorConfig {
    pub enabled: bool,
    pub threshold_db: f32,
    pub ratio: f32,
    pub attack_ms: f32,
    pub release_ms: f32,
    pub makeup_db: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LimiterConfig {
    pub enabled: bool,
    pub ceiling_db: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeEsserConfig {
    pub enabled: bool,
    pub freq_hz: f32,
    pub threshold_db: f32,
    pub max_reduction_db: f32,
}

impl Default for DeEsserConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            freq_hz: 6000.0,
            threshold_db: -32.0,
            max_reduction_db: 6.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoiseConfig {
    pub enabled: bool,
    /// 0..1 bastırma gücü
    pub strength: f32,
}

impl Default for NoiseConfig {
    fn default() -> Self {
        Self { enabled: false, strength: 0.9 }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DspConfig {
    pub master_bypass: bool,
    #[serde(default)]
    pub mute: bool,
    pub input_gain_db: f32,
    pub output_gain_db: f32,
    pub hpf: HpfConfig,
    #[serde(default)]
    pub noise: NoiseConfig,
    pub gate: GateConfig,
    pub eq: EqConfig,
    #[serde(default)]
    pub de_esser: DeEsserConfig,
    pub compressor: CompressorConfig,
    pub limiter: LimiterConfig,
    #[serde(default)]
    pub pro: crate::pro_dsp::ProConfig,
}

impl Default for DspConfig {
    fn default() -> Self {
        Self {
            master_bypass: false,
            mute: false,
            input_gain_db: 3.5,
            output_gain_db: 1.0,
            hpf: HpfConfig {
                enabled: true,
                cutoff_hz: 85.0,
            },
            noise: NoiseConfig { enabled: true, strength: 0.9 },
            gate: GateConfig {
                enabled: true,
                threshold_db: -46.0,
                attack_ms: 4.0,
                release_ms: 140.0,
            },
            eq: EqConfig {
                enabled: true,
                bands: vec![
                    EqBand {
                        id: "b1".into(),
                        label: "Low".into(),
                        freq: 95.0,
                        gain_db: 2.5,
                        q: 0.8,
                        band_type: "lowshelf".into(),
                        enabled: true,
                    },
                    EqBand {
                        id: "b2".into(),
                        label: "Mud".into(),
                        freq: 280.0,
                        gain_db: -3.0,
                        q: 1.6,
                        band_type: "peaking".into(),
                        enabled: true,
                    },
                    EqBand {
                        id: "b3".into(),
                        label: "Body".into(),
                        freq: 1100.0,
                        gain_db: 1.0,
                        q: 1.1,
                        band_type: "peaking".into(),
                        enabled: true,
                    },
                    EqBand {
                        id: "b4".into(),
                        label: "Presence".into(),
                        freq: 4200.0,
                        gain_db: 3.2,
                        q: 1.4,
                        band_type: "peaking".into(),
                        enabled: true,
                    },
                    EqBand {
                        id: "b5".into(),
                        label: "Air".into(),
                        freq: 11500.0,
                        gain_db: 2.0,
                        q: 0.7,
                        band_type: "highshelf".into(),
                        enabled: true,
                    },
                ],
            },
            de_esser: DeEsserConfig::default(),
            compressor: CompressorConfig {
                enabled: true,
                threshold_db: -19.0,
                ratio: 3.5,
                attack_ms: 10.0,
                release_ms: 95.0,
                makeup_db: 3.0,
            },
            limiter: LimiterConfig {
                enabled: true,
                ceiling_db: -1.0,
            },
            pro: Default::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetryData {
    pub input_peak_db: f32,
    pub output_peak_db: f32,
    pub gain_reduction_db: f32,
    pub gate_open: bool,
    pub cpu_load_percent: f32,
    pub latency_ms: f32,
    pub spectrum: Vec<f32>,
    #[serde(default)]
    pub band_gr_db: [f32; 3],
    /// Pro: ekolayzer ekranı için 64 bantlı canlı frekans analizi (0..1)
    #[serde(default)]
    pub eq_spectrum: Vec<f32>,
}

impl Default for TelemetryData {
    fn default() -> Self {
        Self {
            input_peak_db: -60.0,
            output_peak_db: -60.0,
            gain_reduction_db: 0.0,
            gate_open: false,
            cpu_load_percent: 0.8,
            latency_ms: 5.3,
            spectrum: vec![0.04; 32],
            band_gr_db: [0.0; 3],
            eq_spectrum: Vec::new(),
        }
    }
}

#[derive(Clone, Default)]
pub(crate) struct BiquadFilter {
    b0: f32,
    b1: f32,
    b2: f32,
    a1: f32,
    a2: f32,
    z1: f32,
    z2: f32,
}

impl BiquadFilter {
    /// Yalnızca katsayıları kopyalar; süzgecin iç durumu (z1, z2) korunur
    pub(crate) fn copy_coeffs(&mut self, o: &BiquadFilter) {
        self.b0 = o.b0;
        self.b1 = o.b1;
        self.b2 = o.b2;
        self.a1 = o.a1;
        self.a2 = o.a2;
    }

    pub(crate) fn set_lowpass(&mut self, sample_rate: f32, cutoff: f32, q: f32) {
        let w0 = 2.0 * PI * cutoff.clamp(20.0, sample_rate * 0.45) / sample_rate;
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let cos_w0 = w0.cos();
        let a0 = 1.0 + alpha;
        self.b0 = (1.0 - cos_w0) * 0.5 / a0;
        self.b1 = (1.0 - cos_w0) / a0;
        self.b2 = (1.0 - cos_w0) * 0.5 / a0;
        self.a1 = -2.0 * cos_w0 / a0;
        self.a2 = (1.0 - alpha) / a0;
    }

    pub(crate) fn set_notch(&mut self, sample_rate: f32, freq: f32, q: f32) {
        let w0 = 2.0 * PI * freq.clamp(20.0, sample_rate * 0.45) / sample_rate;
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let cos_w0 = w0.cos();
        let a0 = 1.0 + alpha;
        self.b0 = 1.0 / a0;
        self.b1 = -2.0 * cos_w0 / a0;
        self.b2 = 1.0 / a0;
        self.a1 = -2.0 * cos_w0 / a0;
        self.a2 = (1.0 - alpha) / a0;
    }

    pub(crate) fn set_highpass(&mut self, sample_rate: f32, cutoff: f32, q: f32) {
        let w0 = 2.0 * PI * cutoff.clamp(20.0, sample_rate * 0.45) / sample_rate;
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let cos_w0 = w0.cos();

        let b0 = (1.0 + cos_w0) * 0.5;
        let b1 = -(1.0 + cos_w0);
        let b2 = (1.0 + cos_w0) * 0.5;
        let a0 = 1.0 + alpha;
        let a1 = -2.0 * cos_w0;
        let a2 = 1.0 - alpha;

        self.b0 = b0 / a0;
        self.b1 = b1 / a0;
        self.b2 = b2 / a0;
        self.a1 = a1 / a0;
        self.a2 = a2 / a0;
    }

    pub(crate) fn set_peaking(&mut self, sample_rate: f32, freq: f32, gain_db: f32, q: f32) {
        let a = 10.0_f32.powf(gain_db / 40.0);
        let w0 = 2.0 * PI * freq.clamp(20.0, sample_rate * 0.45) / sample_rate;
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let cos_w0 = w0.cos();

        let b0 = 1.0 + alpha * a;
        let b1 = -2.0 * cos_w0;
        let b2 = 1.0 - alpha * a;
        let a0 = 1.0 + alpha / a;
        let a1 = -2.0 * cos_w0;
        let a2 = 1.0 - alpha / a;

        self.b0 = b0 / a0;
        self.b1 = b1 / a0;
        self.b2 = b2 / a0;
        self.a1 = a1 / a0;
        self.a2 = a2 / a0;
    }

    fn set_bandpass(&mut self, sample_rate: f32, freq: f32, q: f32) {
        let w0 = 2.0 * PI * freq.clamp(1000.0, sample_rate * 0.45) / sample_rate;
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let a0 = 1.0 + alpha;
        self.b0 = alpha / a0;
        self.b1 = 0.0;
        self.b2 = -alpha / a0;
        self.a1 = -2.0 * w0.cos() / a0;
        self.a2 = (1.0 - alpha) / a0;
    }

    fn set_shelf(&mut self, sample_rate: f32, freq: f32, gain_db: f32, q: f32, high: bool) {
        let a = 10.0_f32.powf(gain_db / 40.0);
        let w0 = 2.0 * PI * freq.clamp(20.0, sample_rate * 0.45) / sample_rate;
        let cos_w0 = w0.cos();
        let alpha = w0.sin() / (2.0 * q.max(0.1));
        let two_sqrt_a_alpha = 2.0 * a.sqrt() * alpha;

        let (b0, b1, b2, a0, a1, a2) = if high {
            (
                a * ((a + 1.0) + (a - 1.0) * cos_w0 + two_sqrt_a_alpha),
                -2.0 * a * ((a - 1.0) + (a + 1.0) * cos_w0),
                a * ((a + 1.0) + (a - 1.0) * cos_w0 - two_sqrt_a_alpha),
                (a + 1.0) - (a - 1.0) * cos_w0 + two_sqrt_a_alpha,
                2.0 * ((a - 1.0) - (a + 1.0) * cos_w0),
                (a + 1.0) - (a - 1.0) * cos_w0 - two_sqrt_a_alpha,
            )
        } else {
            (
                a * ((a + 1.0) - (a - 1.0) * cos_w0 + two_sqrt_a_alpha),
                2.0 * a * ((a - 1.0) - (a + 1.0) * cos_w0),
                a * ((a + 1.0) - (a - 1.0) * cos_w0 - two_sqrt_a_alpha),
                (a + 1.0) + (a - 1.0) * cos_w0 + two_sqrt_a_alpha,
                -2.0 * ((a - 1.0) + (a + 1.0) * cos_w0),
                (a + 1.0) + (a - 1.0) * cos_w0 - two_sqrt_a_alpha,
            )
        };

        self.b0 = b0 / a0;
        self.b1 = b1 / a0;
        self.b2 = b2 / a0;
        self.a1 = a1 / a0;
        self.a2 = a2 / a0;
    }

    #[inline]
    pub(crate) fn process(&mut self, x: f32) -> f32 {
        let y = self.b0 * x + self.z1;
        let mut z1 = self.b1 * x - self.a1 * y + self.z2;
        let mut z2 = self.b2 * x - self.a2 * y;
        if z1.abs() < 1e-20 {
            z1 = 0.0;
        }
        if z2.abs() < 1e-20 {
            z2 = 0.0;
        }
        self.z1 = z1;
        self.z2 = z2;
        y
    }
}

pub struct DspProcessor {
    sample_rate: f32,
    hpf: BiquadFilter,
    eq_bands: Vec<BiquadFilter>,
    eq_on: Vec<bool>,
    gate_env: f32,
    gate_gain: f32,
    gate_open: bool,
    gate_hold: u32,
    comp_env: f32,
    de_band: BiquadFilter,
    de_env: f32,
    denoiser: Option<Box<Denoiser>>,
    pro: crate::pro_dsp::ProDsp,
    noise_was_on: bool,
    noise_needs_reset: bool,
    sync_key: u64,
    scratch: Vec<f32>,
}

/// Her ses bloğunun başında bir kez hesaplanan zaman sabitleri ve eşikler
struct Prep {
    pro_on: bool,
    gate_thresh: f32,
    gate_att: f32,
    gate_rel: f32,
    gate_hold: u32,
    gate_floor: f32,
    comp_att: f32,
    comp_rel: f32,
    comp_knee_low_lin: f32,
    knee: f32,
    comp_mix: f32,
    makeup: f32,
    de_att: f32,
    de_rel: f32,
    de_thr: f32,
}

impl DspProcessor {
    pub fn new(sample_rate: f32) -> Self {
        let mut proc = Self {
            sample_rate,
            hpf: BiquadFilter::default(),
            eq_bands: vec![BiquadFilter::default(); 5],
            eq_on: vec![true; 5],
            gate_env: 0.0,
            gate_gain: 0.0,
            gate_open: false,
            gate_hold: 0,
            comp_env: 0.0,
            de_band: BiquadFilter::default(),
            de_env: 0.0,
            denoiser: None,
            pro: crate::pro_dsp::ProDsp::new(sample_rate),
            noise_was_on: false,
            noise_needs_reset: false,
            sync_key: 0,
            scratch: Vec::new(),
        };
        proc.sync_filters(&DspConfig::default());
        proc
    }

    fn de_q(cfg: &DspConfig) -> f32 {
        if cfg!(feature = "pro") { cfg.pro.de_esser.q.clamp(0.4, 6.0) } else { 1.5 }
    }

    fn fingerprint(cfg: &DspConfig) -> u64 {
        let mut h: u64 = 0xcbf29ce484222325;
        let mut mix_u32 = |v: u32| {
            h ^= v as u64;
            h = h.wrapping_mul(0x100000001b3);
        };
        mix_u32(cfg.hpf.enabled as u32);
        mix_u32(cfg.hpf.cutoff_hz.to_bits());
        mix_u32(cfg.de_esser.freq_hz.to_bits());
        mix_u32(Self::de_q(cfg).to_bits());
        mix_u32(cfg.eq.enabled as u32);
        mix_u32(cfg.eq.bands.len() as u32);
        for b in &cfg.eq.bands {
            mix_u32(b.freq.to_bits());
            mix_u32(b.gain_db.to_bits());
            mix_u32(b.q.to_bits());
            mix_u32(b.enabled as u32);
            mix_u32(b.band_type.len() as u32);
            for &byte in b.band_type.as_bytes() {
                mix_u32(byte as u32);
            }
        }
        h
    }

    pub fn sync_filters(&mut self, cfg: &DspConfig) {
        // Ayar değişmediyse katsayıları yeniden hesaplama (her ses bloğunda trigonometri yapılmasın)
        let key = Self::fingerprint(cfg);
        if key == self.sync_key {
            return;
        }
        self.sync_key = key;
        self.hpf.set_highpass(self.sample_rate, cfg.hpf.cutoff_hz, 0.707);
        self.de_band.set_bandpass(self.sample_rate, cfg.de_esser.freq_hz, Self::de_q(cfg));
        if self.eq_bands.len() != cfg.eq.bands.len() {
            self.eq_bands.resize(cfg.eq.bands.len(), BiquadFilter::default());
        }
        self.eq_on = cfg.eq.bands.iter().map(|b| b.enabled).collect();
        for (filter, band) in self.eq_bands.iter_mut().zip(cfg.eq.bands.iter()) {
            match band.band_type.as_str() {
                "lowshelf" => filter.set_shelf(self.sample_rate, band.freq, band.gain_db, band.q, false),
                "highshelf" => filter.set_shelf(self.sample_rate, band.freq, band.gain_db, band.q, true),
                "notch" => filter.set_notch(self.sample_rate, band.freq, band.q),
                "lowpass" => filter.set_lowpass(self.sample_rate, band.freq, band.q),
                "highpass" => filter.set_highpass(self.sample_rate, band.freq, band.q),
                _ => filter.set_peaking(self.sample_rate, band.freq, band.gain_db, band.q),
            }
        }
    }

    fn prep(&self, cfg: &DspConfig, pro_on: bool) -> Prep {
        let sr = self.sample_rate;
        let hold_ms = if pro_on { cfg.pro.gate.hold_ms.clamp(0.0, 1000.0) } else { 0.0 };
        let floor_db = if pro_on { cfg.pro.gate.range_db } else { -90.0 };
        let knee = if pro_on { cfg.pro.comp.knee_db.clamp(0.1, 24.0) } else { 6.0 };
        Prep {
            pro_on,
            gate_thresh: db_to_lin(cfg.gate.threshold_db),
            gate_att: (-1.0 / (cfg.gate.attack_ms.max(0.5) * 0.001 * sr)).exp(),
            gate_rel: (-1.0 / (cfg.gate.release_ms.max(1.0) * 0.001 * sr)).exp(),
            gate_hold: (hold_ms * 0.001 * sr) as u32,
            gate_floor: if floor_db <= -90.0 { 0.0 } else { db_to_lin(floor_db) },
            comp_att: (-1.0 / (cfg.compressor.attack_ms.max(0.5) * 0.001 * sr)).exp(),
            comp_rel: (-1.0 / (cfg.compressor.release_ms.max(1.0) * 0.001 * sr)).exp(),
            comp_knee_low_lin: db_to_lin(cfg.compressor.threshold_db - knee * 0.5),
            knee,
            comp_mix: if pro_on { cfg.pro.comp.mix.clamp(0.0, 1.0) } else { 1.0 },
            makeup: db_to_lin(cfg.compressor.makeup_db),
            de_att: (-1.0 / (0.001 * sr)).exp(),
            de_rel: (-1.0 / (0.040 * sr)).exp(),
            de_thr: db_to_lin(cfg.de_esser.threshold_db),
        }
    }

    #[inline(always)]
    fn run_stage(&mut self, st: Stage, mut s: f32, p: &Prep, cfg: &DspConfig, max_gr: &mut f32) -> f32 {
        match st {
            Stage::Gate => {
                if cfg.gate.enabled {
                    let level = s.abs();
                    if level > self.gate_env {
                        self.gate_env = p.gate_att * self.gate_env + (1.0 - p.gate_att) * level;
                    } else {
                        self.gate_env = p.gate_rel * self.gate_env + (1.0 - p.gate_rel) * level;
                    }
                    // Histerezis: açıkken eşiğin 3 dB altına inmeden kapanmaz (titreme/kesilme olmaz)
                    let thr = if self.gate_open { p.gate_thresh * 0.708 } else { p.gate_thresh };
                    if self.gate_env >= thr {
                        self.gate_open = true;
                        self.gate_hold = p.gate_hold;
                    } else if self.gate_hold > 0 {
                        self.gate_hold -= 1;
                    } else {
                        self.gate_open = false;
                    }
                    let target = if self.gate_open { 1.0 } else { p.gate_floor };
                    let coeff = if target > self.gate_gain { p.gate_att } else { p.gate_rel };
                    self.gate_gain = coeff * self.gate_gain + (1.0 - coeff) * target;
                    s *= self.gate_gain;
                } else {
                    self.gate_gain = 1.0;
                }
                s
            }
            Stage::Eq => {
                if cfg.eq.enabled {
                    for (filter, on) in self.eq_bands.iter_mut().zip(self.eq_on.iter()) {
                        if *on {
                            s = filter.process(s);
                        }
                    }
                }
                s
            }
            Stage::DeEsser => {
                if cfg.de_esser.enabled {
                    let band = self.de_band.process(s);
                    let lvl = band.abs();
                    let c = if lvl > self.de_env { p.de_att } else { p.de_rel };
                    self.de_env = c * self.de_env + (1.0 - c) * lvl;
                    if self.de_env > p.de_thr {
                        let env_db = lin_to_db(self.de_env);
                        let gr = ((env_db - cfg.de_esser.threshold_db) * 0.9)
                            .min(cfg.de_esser.max_reduction_db.max(0.0));
                        // Sadece cızırtı bandını kıs, geri kalan sese dokunma
                        s -= band * (1.0 - db_to_lin(-gr));
                    }
                }
                s
            }
            Stage::Comp => {
                if cfg.compressor.enabled {
                    let dry = s;
                    let level = s.abs().max(1e-6);
                    if level > self.comp_env {
                        self.comp_env = p.comp_att * self.comp_env + (1.0 - p.comp_att) * level;
                    } else {
                        self.comp_env = p.comp_rel * self.comp_env + (1.0 - p.comp_rel) * level;
                    }
                    if self.comp_env > p.comp_knee_low_lin {
                        let env_db = lin_to_db(self.comp_env);
                        let over = env_db - cfg.compressor.threshold_db;
                        let slope = 1.0 - 1.0 / cfg.compressor.ratio.max(1.0);
                        let knee = p.knee;
                        let gr_db = if 2.0 * over < -knee {
                            0.0
                        } else if 2.0 * over.abs() <= knee {
                            slope * (over + knee / 2.0).powi(2) / (2.0 * knee)
                        } else {
                            slope * over
                        };
                        if gr_db > *max_gr {
                            *max_gr = gr_db;
                        }
                        if gr_db > 0.0 {
                            s *= db_to_lin(-gr_db);
                        }
                    }
                    s *= p.makeup;
                    if p.comp_mix < 0.999 {
                        // Paralel sıkıştırma: işlenmiş ve işlenmemiş ses karıştırılır
                        s = dry * (1.0 - p.comp_mix) + s * p.comp_mix;
                    }
                }
                s
            }
            other => {
                if p.pro_on {
                    self.pro.stage_sample(other, s, &cfg.pro)
                } else {
                    s
                }
            }
        }
    }

    pub fn process_buffer(&mut self, buffer: &mut [f32], cfg: &DspConfig) -> TelemetryData {
        let mut in_peak = 0.0_f32;
        let mut out_peak = 0.0_f32;
        let mut max_gr_db = 0.0_f32;

        let in_gain = db_to_lin(cfg.input_gain_db);
        let out_gain = db_to_lin(cfg.output_gain_db);
        let ceiling_lin = db_to_lin(cfg.limiter.ceiling_db);

        let pro_on = cfg!(feature = "pro") && !cfg.master_bypass;
        let p = self.prep(cfg, pro_on);
        let (order, order_len) = parse_order(&cfg.pro.order);
        let lim_knee = if pro_on { cfg.pro.limiter.knee.clamp(0.3, 0.95) } else { 0.7 };
        let invert = pro_on && cfg.pro.out.invert;
        if pro_on {
            self.pro.prepare(&cfg.pro);
        }

        // Yapay zeka gürültü bastırma: tüm bloğa tek seferde (RNNoise çerçeve tabanlı)
        let noise_on = cfg.noise.enabled && !cfg.master_bypass;
        if noise_on {
            let rate = self.sample_rate;
            let d = self.denoiser.get_or_insert_with(|| Box::new(Denoiser::new(rate)));
            if self.noise_needs_reset {
                d.reset();
                self.noise_needs_reset = false;
            }
            self.scratch.clear();
            self.scratch.extend(buffer.iter().map(|x| *x * in_gain));
            d.process(&mut self.scratch, cfg.noise.strength);
        } else if self.noise_was_on {
            self.noise_needs_reset = true; // kapatınca bellek bırakılır, tekrar açılınca sıfırlanır
        }
        self.noise_was_on = noise_on;

        let mut bins = [0.0_f32; 32];
        let chunk_len = (buffer.len() / 32).max(1);

        for (i, sample) in buffer.iter_mut().enumerate() {
            let raw = *sample * in_gain;
            let abs_in = raw.abs();
            if abs_in > in_peak {
                in_peak = abs_in;
            }
            let mut s = if noise_on { self.scratch[i] } else { raw };

            if !cfg.master_bypass {
                if cfg.hpf.enabled {
                    s = self.hpf.process(s);
                }

                for st in order.iter().take(order_len) {
                    s = self.run_stage(*st, s, &p, cfg, &mut max_gr_db);
                }

                s *= out_gain;

                if cfg.limiter.enabled {
                    // Yumuşak limiter: tavana yaklaşırken tanh ile sıkıştırır, sert kırpma sesi olmaz
                    let knee_start = ceiling_lin * lim_knee;
                    let a = s.abs();
                    if a > knee_start {
                        let range = ceiling_lin - knee_start;
                        s = s.signum() * (knee_start + range * ((a - knee_start) / range).tanh());
                    }
                    s = s.clamp(-ceiling_lin, ceiling_lin);
                }
                if invert {
                    s = -s;
                }
            } else {
                s *= out_gain;
            }

            if !s.is_finite() || cfg.mute {
                s = 0.0;
            }
            *sample = s;
            self.pro.analyzer.push(s);
            let abs_out = s.abs();
            if abs_out > out_peak {
                out_peak = abs_out;
            }

            let bin = (i / chunk_len).min(31);
            if abs_out > bins[bin] {
                bins[bin] = abs_out;
            }
        }
        // dB dönüşümü örnek başına değil, bölme başına bir kez
        let spectrum: Vec<f32> = bins
            .iter()
            .map(|&v| ((lin_to_db(v) + 60.0) / 60.0).clamp(0.04, 1.0))
            .collect();

        TelemetryData {
            input_peak_db: lin_to_db(in_peak).clamp(-60.0, 0.0),
            output_peak_db: lin_to_db(out_peak).clamp(-60.0, 0.0),
            gain_reduction_db: max_gr_db,
            gate_open: self.gate_gain > 0.35,
            cpu_load_percent: 0.9,
            latency_ms: 5.3,
            spectrum,
            band_gr_db: if pro_on { self.pro.take_band_gr() } else { [0.0; 3] },
            eq_spectrum: self.pro.analyzer.bands(),
        }
    }
}

#[inline]
fn db_to_lin(db: f32) -> f32 {
    10.0_f32.powf(db / 20.0)
}

#[inline]
fn lin_to_db(lin: f32) -> f32 {
    20.0 * lin.max(1e-6).log10()
}

#[cfg(test)]
#[allow(clippy::field_reassign_with_default)]
mod tests {
    use super::*;

    fn rms_gain_db(freq: f32, cfg: &DspConfig) -> f32 {
        let sr = 48000.0;
        let mut p = DspProcessor::new(sr);
        p.sync_filters(cfg);
        let n = 48000;
        let mut buf: Vec<f32> = (0..n)
            .map(|i| 0.05 * (2.0 * PI * freq * i as f32 / sr).sin())
            .collect();
        let input_rms = (buf.iter().map(|x| x * x).sum::<f32>() / n as f32).sqrt();
        p.process_buffer(&mut buf, cfg);
        let tail = &buf[n / 2..];
        let out_rms = (tail.iter().map(|x| x * x).sum::<f32>() / tail.len() as f32).sqrt();
        20.0 * (out_rms / input_rms).log10()
    }

    fn flat_eq_only(band_type: &str, freq: f32, gain: f32) -> DspConfig {
        let mut cfg = DspConfig::default();
        cfg.input_gain_db = 0.0;
        cfg.noise.enabled = false;
        cfg.output_gain_db = 0.0;
        cfg.hpf.enabled = false;
        cfg.gate.enabled = false;
        cfg.de_esser.enabled = false;
        cfg.compressor.enabled = false;
        cfg.limiter.enabled = false;
        cfg.eq.bands.truncate(1);
        cfg.eq.bands[0].band_type = band_type.into();
        cfg.eq.bands[0].freq = freq;
        cfg.eq.bands[0].gain_db = gain;
        cfg
    }

    #[test]
    fn lowshelf_boosts_lows_not_highs() {
        let cfg = flat_eq_only("lowshelf", 200.0, 6.0);
        assert!((rms_gain_db(40.0, &cfg) - 6.0).abs() < 1.0);
        assert!(rms_gain_db(5000.0, &cfg).abs() < 1.0);
    }

    #[test]
    fn highshelf_boosts_highs_not_lows() {
        let cfg = flat_eq_only("highshelf", 4000.0, 6.0);
        assert!((rms_gain_db(12000.0, &cfg) - 6.0).abs() < 1.0);
        assert!(rms_gain_db(100.0, &cfg).abs() < 1.0);
    }

    #[test]
    fn default_chain_stays_finite_and_under_ceiling() {
        let cfg = DspConfig::default();
        let mut p = DspProcessor::new(44100.0);
        let mut buf: Vec<f32> = (0..44100).map(|i| (i as f32 * 0.05).sin()).collect();
        p.process_buffer(&mut buf, &cfg);
        let ceiling = db_to_lin(cfg.limiter.ceiling_db) + 1e-4;
        assert!(buf.iter().all(|x| x.is_finite() && x.abs() <= ceiling));
    }
}

#[cfg(test)]
mod tests_extra {
    use super::*;

    #[test]
    fn de_esser_reduces_sibilance_band_only() {
        let sr = 48000.0;
        let mut cfg = DspConfig::default();
        cfg.input_gain_db = 0.0;
        cfg.noise.enabled = false;
        cfg.output_gain_db = 0.0;
        cfg.hpf.enabled = false;
        cfg.gate.enabled = false;
        cfg.eq.enabled = false;
        cfg.compressor.enabled = false;
        cfg.limiter.enabled = false;
        cfg.de_esser.freq_hz = 6000.0;
        cfg.de_esser.threshold_db = -40.0;
        cfg.de_esser.max_reduction_db = 9.0;

        let measure = |f: f32, on: bool| {
            let mut c = cfg.clone();
            c.de_esser.enabled = on;
            let mut p = DspProcessor::new(sr);
            p.sync_filters(&c);
            let mut buf: Vec<f32> = (0..48000).map(|i| 0.2 * (2.0 * PI * f * i as f32 / sr).sin()).collect();
            p.process_buffer(&mut buf, &c);
            let t = &buf[24000..];
            (t.iter().map(|x| x * x).sum::<f32>() / t.len() as f32).sqrt()
        };
        let hiss_drop = 20.0 * (measure(6000.0, true) / measure(6000.0, false)).log10();
        let voice_drop = 20.0 * (measure(300.0, true) / measure(300.0, false)).log10();
        assert!(hiss_drop < -4.0, "6 kHz yeterince kısılmadı: {hiss_drop}");
        assert!(voice_drop.abs() < 0.5, "300 Hz etkilendi: {voice_drop}");
    }

    #[test]
    fn soft_limiter_never_exceeds_ceiling() {
        let mut cfg = DspConfig::default();
        cfg.input_gain_db = 24.0;
        let mut p = DspProcessor::new(48000.0);
        let mut buf: Vec<f32> = (0..48000).map(|i| (i as f32 * 0.03).sin()).collect();
        p.process_buffer(&mut buf, &cfg);
        let ceil = db_to_lin(cfg.limiter.ceiling_db) + 1e-4;
        assert!(buf.iter().all(|x| x.abs() <= ceil));
    }
}
