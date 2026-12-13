<div align="center">

# Boveya Audio

**v1.0.1** · Gerçek zamanlı mikrofon ses işleme ve gürültü engelleme stüdyosu.  
Yapay zekâ destekli gürültü engelleme, etkileşimli parametrik ekolayzer, dinamik işleme ve Soundpad tek uygulamada.

![Windows 10/11](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(64--bit)-18191d?style=flat-square&logo=windows)
![Sürüm](https://img.shields.io/badge/S%C3%BCr%C3%BCm-v1.0.1-d0b57c?style=flat-square)
![Mimari](https://img.shields.io/badge/Altyap%C4%B1-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20React-90b09c?style=flat-square)
![Gizlilik](https://img.shields.io/badge/Ses%20%C4%B0%C5%9Fleme-%25100%20Yerel-2b2d33?style=flat-square)

[Web sitesi](https://scrawes.github.io/BoveyaAudio/) · [İndir](https://github.com/scrawes/BoveyaAudio/releases/latest) · [Sürüm notları](CHANGELOG.md)

![Boveya Audio](docs/screenshots/02-motor-aktif.png)

</div>

---

## Genel bakış

Boveya Audio, mikrofon girişini Rust tabanlı gerçek zamanlı DSP motoruyla işleyerek Discord, OBS Studio, Zoom, Microsoft Teams ve oyunlara temiz, dengeli ve yayın kalitesinde ses iletir. Tüm ses işleme bilgisayarınızda yerel olarak gerçekleşir; hiçbir ses verisi dışarıya gönderilmez.

**Platform:** Windows 10 ve Windows 11 (64-bit)

## Özellikler

| Özellik | Açıklama |
|---|---|
| **AI Gürültü Engelleme** | RNNoise sinir ağı ile klavye, fan, klima ve arka plan gürültüsünü bastırır. Bastırma gücü ayarlanabilir, ek gecikme yaklaşık 10 ms'dir. |
| **Yeniden Sıralanabilir Sinyal Yolu** | AI Gürültü Engelleme, High-Pass, Ekolayzer, Noise Gate, De-Esser, Kompresör ve Soft Limiter. Çekirdek modüller sürükle-bırak ile anında yeniden sıralanabilir. |
| **10 Bantlı Parametrik Ekolayzer** | Çan, alçak/yüksek raf, notch, high-pass ve low-pass filtreler; canlı 64 bantlı FFT spektrum analizörü, 19 hazır ayar ve etki yüzdesi kaydırıcısı. |
| **Stüdyo İş Akışı** | A/B karşılaştırma, `Ctrl+Z` / `Ctrl+Y` geri al/yinele, hassas döner düğmeler (Shift ile ince ayar, çift tıkla sıfırla) ve kanvas LED tepe ölçerler. |
| **Otomatik Ortam Ölçümü** | 3 veya 5 saniyelik sessiz ortam ölçümüyle Noise Gate eşiği otomatik kalibre edilir. |
| **Profiller & Otomatik Profil** | Yayın, Oyun, Erkek/Kadın Ses, Gürültülü Oda, Stüdyo Vokal ve Bypass profilleri; özel profil kaydetme ve öndeki uygulamaya göre otomatik profil geçişi. |
| **Soundpad** | MP3, WAV, OGG, FLAC, M4A ve AAC efektlerini genel kısayol tuşlarıyla mikrofona karıştırır; isteğe bağlı kulaklık dinlemesi, döngü ve arama sunar. |
| **Ekran Göstergesi (Overlay)** | Tıklamaları engellemeden köşede duran durum göstergesi: 4 stil, 4 köşe, canlı ses seviyesi ve isteğe bağlı CPU göstergesi. |
| **Düşük Yük & Sistem Tepsisi** | Kilitsiz ses yapı senkronizasyonu, sıfır bellek tahsisli FFT analizörü, pencere kapatıldığında sistem tepsisinde kesintisiz çalışma. |

## Kurulum

1. [Releases](https://github.com/scrawes/BoveyaAudio/releases/latest) sayfasından `Boveya Audio_..._x64-setup.exe` dosyasını indirin.
2. Dosyayı çalıştırın ve kurulum sihirbazındaki adımları izleyin. Yönetici izni gerekmez.
3. Boveya Audio'yu açın ve ilk açılışta görüntülenen **Kurulum Sihirbazı**nı tamamlayın.

> Uygulama henüz dijital olarak imzalanmamıştır. Windows SmartScreen uyarısı görüntülenirse **Ek bilgi** ve ardından **Yine de çalıştır** seçeneğini kullanın.

## Discord, OBS ve Zoom ile kullanım

Bu uygulamalar yalnızca Windows'ta tanımlı cihazlardan ses alabilir. Boveya Audio işlenmiş sesi sanal bir mikrofon cihazına yönlendirir:

1. Kurulum sihirbazında **Sanal mikrofonu kur** düğmesini kullanın. Sürücü olarak VB-Audio Virtual Cable, üreticinin resmi sitesinden indirilir ve yönetici izniyle kurulur.
2. Boveya Audio'da **Giriş** olarak gerçek mikrofonunuzu, **Çıkış** olarak **CABLE Input** cihazını seçin.
3. Discord, OBS veya Zoom'da mikrofon olarak **CABLE Output** cihazını seçin.

Sihirbazı daha sonra üst çubuktaki **Overlay ve ayarlar** menüsünden **Kurulum sihirbazını aç** seçeneğiyle yeniden başlatabilirsiniz.

## Arayüz

| Gürültü engelleme | Kompresör | Ekolayzer |
|---|---|---|
| ![Gürültü engelleme](docs/screenshots/01-temizlik.png) | ![Kompresör](docs/screenshots/03-dinamik.png) | ![Ekolayzer](docs/screenshots/04-ekolayzer.png) |

| Ortam ölçümü | Kurulum sihirbazı |
|---|---|
| ![Ortam ölçümü](docs/screenshots/09-ortam-dinle.png) | ![Kurulum sihirbazı](docs/screenshots/11-kurulum-sihirbazi-1.png) |

![Ekran göstergesi stilleri](docs/screenshots/05-overlay-stilleri.png)

## Gizlilik

Ses işleme tamamen bilgisayarınızda yapılır ve ses verisi hiçbir sunucuya gönderilmez. Uygulama yalnızca isteğe bağlı sanal mikrofon sürücüsünü indirirken internet bağlantısı kullanır.

## Geliştirme

Gereksinimler: **Node.js 20+**, **Rust (stable)** ve Windows için **Visual Studio C++ Build Tools**.

```bash
npm install
npm run tauri dev        # geliştirme modu
npm run tauri build      # kurulum dosyası üretimi
cd src-tauri && cargo test
```

Windows'ta kaynak koddan hızlı derleme için `KURULUM.bat` dosyası kullanılabilir. Betik gerekli araçları denetler, uygulamayı derler ve masaüstüne kısayol oluşturur. Hata durumunda ayrıntılar `kurulum-log.txt` dosyasına yazılır.

### Proje yapısı

| Dizin | İçerik |
|---|---|
| `src/` | Arayüz (React, TypeScript, Tailwind CSS) |
| `src/studio/` | Stüdyo görünümü, döner düğmeler, kanvas LED ölçerler ve parametrik EQ editörü |
| `src/soundpad/` | Soundpad arayüzü, kısayol yönetimi ve durum kancası |
| `src-tauri/src/dsp.rs` | Gerçek zamanlı DSP işleme zinciri ve biquad filtreler |
| `src-tauri/src/denoise.rs` | RNNoise tabanlı yapay zekâ gürültü engelleme |
| `src-tauri/src/pro_dsp.rs` | 1024 noktalık FFT canlı frekans analizörü ve aşama sıralama |
| `src-tauri/src/soundpad.rs` | Soundpad ses çözümleme ve karıştırıcı |
| `src-tauri/src/audio_io.rs` | Cihaz eşleştirme, halka tampon ve WASAPI/cpal akışları |
| `src-tauri/src/lib.rs` | Uygulama çekirdeği, sistem tepsisi ve ekran göstergesi |
| `docs/` | Web sitesi ve ekran görüntüleri |

### Sürüm yayınlama

Sürüm etiketi gönderildiğinde GitHub Actions kurulum dosyasını derler ve Releases sayfasına yükler:

```bash
git tag v1.0.1
git push origin v1.0.1
```
