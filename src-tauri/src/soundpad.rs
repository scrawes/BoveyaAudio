//! Soundpad: ses dosyalarını çözer ve mikrofon çıkışına (ve isteğe bağlı kulaklığa) karıştırır.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

/// Bir ses dosyasının tek kanala indirilmiş hali
pub struct Sound {
    pub samples: Vec<f32>,
    pub rate: u32,
}

impl Sound {
    pub fn duration_secs(&self) -> f32 {
        self.samples.len() as f32 / self.rate.max(1) as f32
    }
}

/// Bellekte tutulacak en uzun ses (saniye)
const MAX_SECS: u32 = 240;

pub fn decode_file(path: &str) -> Result<Sound, String> {
    use symphonia::core::audio::SampleBuffer;
    use symphonia::core::codecs::DecoderOptions;
    use symphonia::core::errors::Error;
    use symphonia::core::formats::FormatOptions;
    use symphonia::core::io::MediaSourceStream;
    use symphonia::core::meta::MetadataOptions;
    use symphonia::core::probe::Hint;

    let file = std::fs::File::open(path).map_err(|e| format!("Dosya açılamadı: {e}"))?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = std::path::Path::new(path).extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }
    let probed = symphonia::default::get_probe()
        .format(&hint, mss, &FormatOptions::default(), &MetadataOptions::default())
        .map_err(|_| "Bu dosya biçimi desteklenmiyor. MP3, WAV, OGG, FLAC ve M4A kullanılabilir.".to_string())?;
    let mut format = probed.format;
    let track = format.default_track().ok_or("Dosyada ses kanalı bulunamadı.")?;
    let track_id = track.id;
    let rate = track.codec_params.sample_rate.ok_or("Örnekleme hızı okunamadı.")?;
    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|_| "Ses çözücü başlatılamadı.".to_string())?;

    let mut out: Vec<f32> = Vec::new();
    let mut sb: Option<(SampleBuffer<f32>, symphonia::core::audio::SignalSpec)> = None;
    let limit = (rate * MAX_SECS) as usize;
    loop {
        let packet = match format.next_packet() {
            Ok(p) => p,
            Err(Error::IoError(_)) | Err(Error::ResetRequired) => break,
            Err(e) => {
                if out.is_empty() {
                    return Err(format!("Dosya okunamadı: {e}"));
                }
                break;
            }
        };
        if packet.track_id() != track_id {
            continue;
        }
        match decoder.decode(&packet) {
            Ok(buf) => {
                let spec = *buf.spec();
                let ch = spec.channels.count().max(1);
                let needed = buf.capacity() * ch;
                if sb.as_ref().map(|(b, sp)| *sp != spec || b.capacity() < needed).unwrap_or(true) {
                    sb = Some((SampleBuffer::<f32>::new(buf.capacity() as u64, spec), spec));
                }
                let buf_ref = &mut sb.as_mut().unwrap().0;
                buf_ref.copy_interleaved_ref(buf);
                for frame in buf_ref.samples().chunks(ch) {
                    out.push(frame.iter().sum::<f32>() / ch as f32);
                }
            }
            Err(Error::DecodeError(_)) => continue,
            Err(_) => break,
        }
        if out.len() >= limit {
            out.truncate(limit);
            break;
        }
    }
    if out.is_empty() {
        return Err("Dosyadan ses okunamadı.".into());
    }
    Ok(Sound { samples: out, rate })
}

struct Voice {
    id: String,
    sound: Arc<Sound>,
    pos: f64,
    gain: f32,
    looping: bool,
    fade_pos: u32,
}

/// Çalan sesleri toplayan karıştırıcı. Her çıkış (mikrofon, kulaklık) kendi karıştırıcısını kullanır.
pub struct Mixer {
    voices: Vec<Voice>,
    pub master: f32,
}

impl Default for Mixer {
    fn default() -> Self {
        Self { voices: Vec::new(), master: 1.0 }
    }
}

impl Mixer {
    pub fn play(&mut self, id: &str, sound: Arc<Sound>, gain: f32, looping: bool) {
        // Aynı ses yeniden tetiklenirse baştan başlar
        self.voices.retain(|v| v.id != id);
        self.voices.push(Voice { id: id.to_string(), sound, pos: 0.0, gain, looping, fade_pos: 0 });
    }

    pub fn stop(&mut self, id: &str) {
        self.voices.retain(|v| v.id != id);
    }

    pub fn stop_all(&mut self) {
        self.voices.clear();
    }

    #[cfg_attr(not(test), allow(dead_code))]
    pub fn is_empty(&self) -> bool {
        self.voices.is_empty()
    }

    /// (kimlik, ilerleme 0..1)
    pub fn playing(&self) -> Vec<(String, f32)> {
        self.voices
            .iter()
            .map(|v| (v.id.clone(), (v.pos / v.sound.samples.len().max(1) as f64) as f32))
            .collect()
    }

    /// Çıkış hızında bir sonraki örneği üretir
    #[inline]
    pub fn next(&mut self, out_rate: f32) -> f32 {
        if self.voices.is_empty() {
            return 0.0;
        }
        let mut sum = 0.0f32;
        let mut any_finished = false;
        for v in self.voices.iter_mut() {
            let s = &v.sound.samples;
            let i = v.pos as usize;
            if i + 1 >= s.len() {
                if v.looping {
                    v.pos = 0.0;
                } else {
                    any_finished = true;
                }
                continue;
            }
            let f = (v.pos - i as f64) as f32;
            let fade = if v.fade_pos < 64 {
                v.fade_pos += 1;
                v.fade_pos as f32 / 64.0
            } else {
                1.0
            };
            sum += (s[i] + (s[i + 1] - s[i]) * f) * v.gain * fade;
            v.pos += v.sound.rate as f64 / out_rate as f64;
            if !v.looping && (v.pos as usize) + 1 >= s.len() {
                any_finished = true;
            }
        }
        if any_finished {
            self.voices.retain(|v| v.looping || (v.pos as usize) + 1 < v.sound.samples.len());
        }
        sum * self.master
    }
}

pub type SharedMixer = Arc<Mutex<Mixer>>;

/// Uygulama durumunda tutulan Soundpad verisi
pub struct Hub {
    pub sounds: Mutex<HashMap<String, Arc<Sound>>>,
    pub out: SharedMixer,
    pub monitor: SharedMixer,
}

impl Hub {
    pub fn new() -> Self {
        Self {
            sounds: Mutex::new(HashMap::new()),
            out: Arc::new(Mutex::new(Mixer::default())),
            monitor: Arc::new(Mutex::new(Mixer::default())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_wav(path: &std::path::Path, rate: u32, secs: f32) {
        let n = (rate as f32 * secs) as u32;
        let mut b: Vec<u8> = Vec::new();
        let data_len = n * 2;
        b.extend(b"RIFF");
        b.extend((36 + data_len).to_le_bytes());
        b.extend(b"WAVEfmt ");
        b.extend(16u32.to_le_bytes());
        b.extend(1u16.to_le_bytes());
        b.extend(1u16.to_le_bytes());
        b.extend(rate.to_le_bytes());
        b.extend((rate * 2).to_le_bytes());
        b.extend(2u16.to_le_bytes());
        b.extend(16u16.to_le_bytes());
        b.extend(b"data");
        b.extend(data_len.to_le_bytes());
        for i in 0..n {
            let s = (0.5 * (2.0 * std::f32::consts::PI * 440.0 * i as f32 / rate as f32).sin() * 32767.0) as i16;
            b.extend(s.to_le_bytes());
        }
        std::fs::write(path, b).unwrap();
    }

    #[test]
    fn decodes_wav_and_plays_to_end() {
        let p = std::env::temp_dir().join("boveya_test_tone.wav");
        write_wav(&p, 44100, 0.5);
        let s = decode_file(p.to_str().unwrap()).expect("çözülmeli");
        assert_eq!(s.rate, 44100);
        assert!((s.duration_secs() - 0.5).abs() < 0.02);
        let peak = s.samples.iter().fold(0.0f32, |m, x| m.max(x.abs()));
        assert!(peak > 0.45 && peak < 0.55, "tepe {peak}");

        let mut m = Mixer::default();
        m.play("a", Arc::new(s), 1.0, false);
        let mut energy = 0.0;
        let mut n = 0;
        while !m.is_empty() && n < 200_000 {
            let x = m.next(48000.0);
            energy += x * x;
            n += 1;
        }
        assert!(m.is_empty(), "ses bitince karıştırıcı boşalmalı");
        let secs = n as f32 / 48000.0;
        assert!((secs - 0.5).abs() < 0.03, "süre {secs}");
        assert!(energy > 100.0);
    }

    #[test]
    fn loop_continues_and_stop_works() {
        let s = Arc::new(Sound { samples: vec![0.5; 1000], rate: 48000 });
        let mut m = Mixer::default();
        m.play("l", s, 1.0, true);
        for _ in 0..5000 {
            m.next(48000.0);
        }
        assert!(!m.is_empty());
        m.stop("l");
        assert!(m.is_empty());
        assert_eq!(m.next(48000.0), 0.0);
    }

    #[test]
    fn unsupported_file_gives_error() {
        let p = std::env::temp_dir().join("boveya_not_audio.mp3");
        std::fs::write(&p, b"bu bir ses dosyasi degil").unwrap();
        assert!(decode_file(p.to_str().unwrap()).is_err());
    }
}
