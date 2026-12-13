//! Yapay zeka (RNNoise) tabanlı gürültü bastırma — klavye, fan, klima, arka plan konuşması.
//! RNNoise 48 kHz / 480 örneklik çerçevelerle çalışır; farklı hızlarda doğrusal dönüşüm yapılır.
use nnnoiseless::DenoiseState;
use std::collections::VecDeque;

const FRAME: usize = DenoiseState::FRAME_SIZE; // 480
const RNN_RATE: f32 = 48_000.0;
const I16: f32 = 32768.0;

/// Akış hâlinde doğrusal örnekleme hızı dönüştürücü.
struct Resampler {
    step: f32,
    pos: f32,
    prev: f32,
}

impl Resampler {
    fn new(in_rate: f32, out_rate: f32) -> Self {
        Self { step: in_rate / out_rate, pos: 0.0, prev: 0.0 }
    }
    fn reset(&mut self) {
        self.pos = 0.0;
        self.prev = 0.0;
    }
    #[inline]
    fn push(&mut self, x: f32, out: &mut impl FnMut(f32)) {
        while self.pos < 1.0 {
            out(self.prev + (x - self.prev) * self.pos);
            self.pos += self.step;
        }
        self.pos -= 1.0;
        self.prev = x;
    }
}

pub struct Denoiser {
    state: Box<DenoiseState<'static>>,
    up: Option<Resampler>,
    down: Option<Resampler>,
    in48: VecDeque<f32>,
    frame_out: Vec<f32>,
    outq: VecDeque<f32>,
    prime: usize,
    warmup: u8,
}

impl Denoiser {
    pub fn new(sample_rate: f32) -> Self {
        let same = (sample_rate - RNN_RATE).abs() < 1.0;
        let prime = (FRAME as f32 * sample_rate / RNN_RATE).ceil() as usize + 8;
        let mut outq = VecDeque::with_capacity(prime * 4);
        outq.extend(std::iter::repeat_n(0.0, prime));
        Self {
            state: DenoiseState::new(),
            up: if same { None } else { Some(Resampler::new(sample_rate, RNN_RATE)) },
            down: if same { None } else { Some(Resampler::new(RNN_RATE, sample_rate)) },
            in48: VecDeque::with_capacity(FRAME * 2),
            frame_out: vec![0.0; FRAME],
            outq,
            prime,
            warmup: 2,
        }
    }

    pub fn reset(&mut self) {
        self.state = DenoiseState::new();
        if let Some(r) = self.up.as_mut() {
            r.reset();
        }
        if let Some(r) = self.down.as_mut() {
            r.reset();
        }
        self.in48.clear();
        self.frame_out.fill(0.0);
        self.outq.clear();
        self.outq.extend(std::iter::repeat_n(0.0, self.prime));
        self.warmup = 2;
    }

    /// Gecikme (ms): bir çerçeve ≈ 10 ms.
    pub const LATENCY_MS: f32 = 10.0;

    /// `strength` 0..1: 1 = tam bastırma, daha düşük = orijinalle karışım.
    /// Döndürdüğü değer son çerçevenin konuşma olasılığı (0..1).
    pub fn process(&mut self, buf: &mut [f32], strength: f32) -> f32 {
        let strength = strength.clamp(0.0, 1.0);
        let mut vad = 0.0;
        let mut frame_in = [0.0_f32; FRAME];
        for s in buf.iter_mut() {
            // 1) Girişi 48 kHz'e getir
            let x = *s;
            match self.up.as_mut() {
                Some(r) => {
                    let v = &mut self.in48;
                    r.push(x, &mut |y| v.push_back(y));
                }
                None => self.in48.push_back(x),
            }
            // 2) Tam çerçeve oluştuysa RNNoise'tan geçir
            while self.in48.len() >= FRAME {
                for d in frame_in.iter_mut() {
                    let s48 = self.in48.pop_front().unwrap_or(0.0);
                    *d = (s48 * I16).clamp(-I16, I16 - 1.0);
                }
                vad = self.state.process_frame(&mut self.frame_out, &frame_in);
                if self.warmup > 0 {
                    // İlk çerçeveler fade-in artefaktı içerir
                    self.warmup -= 1;
                    self.frame_out.iter_mut().for_each(|v| *v = 0.0);
                }
                for (&o, &inp) in self.frame_out.iter().zip(frame_in.iter()) {
                    let wet = o / I16;
                    let dry = inp / I16;
                    let y = dry + (wet - dry) * strength;
                    match self.down.as_mut() {
                        Some(r) => {
                            let q = &mut self.outq;
                            r.push(y, &mut |z| q.push_back(z));
                        }
                        None => self.outq.push_back(y),
                    }
                }
            }
            // 3) Çıkıştan bir örnek ver
            *s = self.outq.pop_front().unwrap_or(0.0);
        }
        vad
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    fn lcg(seed: &mut u32) -> f32 {
        *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (*seed >> 8) as f32 / (1u32 << 24) as f32 * 2.0 - 1.0
    }

    fn rms(x: &[f32]) -> f32 {
        (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
    }

    #[test]
    fn white_noise_is_strongly_reduced() {
        for rate in [48_000.0_f32, 44_100.0] {
            let mut d = Denoiser::new(rate);
            let mut seed = 7;
            let n = rate as usize * 2;
            let mut buf: Vec<f32> = (0..n).map(|_| 0.05 * lcg(&mut seed)).collect();
            let before = rms(&buf[n / 2..]);
            for chunk in buf.chunks_mut(441) {
                d.process(chunk, 1.0);
            }
            let after = rms(&buf[n / 2..]);
            assert!(buf.iter().all(|v| v.is_finite()));
            assert!(after < before * 0.75, "rate {rate}: {before} -> {after}");
        }
    }

    #[test]
    fn output_is_finite_and_bounded_for_tone() {
        let mut d = Denoiser::new(48_000.0);
        let mut buf: Vec<f32> = (0..48_000).map(|i| 0.3 * (2.0 * PI * 300.0 * i as f32 / 48_000.0).sin()).collect();
        for chunk in buf.chunks_mut(512) {
            d.process(chunk, 1.0);
        }
        assert!(buf.iter().all(|v| v.is_finite() && v.abs() <= 1.5));
    }

    #[test]
    fn zero_strength_passes_signal_delayed() {
        let mut d = Denoiser::new(48_000.0);
        let mut buf: Vec<f32> = (0..48_000).map(|i| 0.2 * (2.0 * PI * 440.0 * i as f32 / 48_000.0).sin()).collect();
        let orig_rms = rms(&buf[24_000..]);
        for chunk in buf.chunks_mut(480) {
            d.process(chunk, 0.0);
        }
        let out_rms = rms(&buf[24_000..]);
        assert!((out_rms / orig_rms - 1.0).abs() < 0.05);
    }

    #[test]
    fn reset_restores_clean_state() {
        let mut d = Denoiser::new(44_100.0);
        let mut buf: Vec<f32> = (0..4410).map(|i| 0.25 * (2.0 * PI * 440.0 * i as f32 / 44_100.0).sin()).collect();
        d.process(&mut buf, 1.0);
        d.reset();
        assert!(d.in48.is_empty());
        assert_eq!(d.outq.len(), d.prime);
        assert_eq!(d.warmup, 2);
        let mut silence = vec![0.0; 960];
        d.process(&mut silence, 1.0);
        assert!(silence.iter().all(|v| v.is_finite() && v.abs() < 1e-6));
    }
}
