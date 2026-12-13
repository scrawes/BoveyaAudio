# Sürüm notları

## 1.0.1
- **v3 Yeni Nesil Stüdyo Arayüzü**: Obsidyen-grafit yüzeyler, sıcak şampanya ve adaçayı renk paleti, ince üst parlamalı paneller, koyu sistem açılır listeleri ve daha hızlı (720 ms) açılış animasyonu
- **Stüdyo İş Akışı**:
  - Sinyal yolunda çekirdek modüllerin (Ekolayzer, Noise Gate, De-Esser, Kompresör) sürükle-bırak ve ok tuşlarıyla anlık sıralanabilmesi + satır üzerinde canlı parametre özeti
  - A/B karşılaştırma düğmesi (`A | B`), `Ctrl+Z` / `Ctrl+Y` (`Ctrl+Shift+Z`) klavye kısayolları ile geri al/yinele
  - Giriş/çıkış bölümünde tek tıkla ses cihazı yenileme ve sanal mikrofon bağlantı göstergesi
  - Ekolayzerde seçili bandın bireysel frekans tepki dolgusu; Soundpad'de 6+ ses için anlık arama kutusu
- **Performans & Ses Motoru Optimizasyonları**:
  - Ses işleme thread'inde kilitsiz (atomik sürüm kontrollü) ayar senkronizasyonu ve `try_lock` ile kesintisiz telemetri aktarımı
  - Çıkış halka tamponunda kısa kilitli toplu okuma, RNNoise'ta `VecDeque` çerçeve kuyruğu ve bellek ayırmadan sıfırlama
  - Sıfır bellek tahsisli 1024 noktalık FFT analizörü (önceden hesaplanmış bant aralıkları ve twiddle tabloları)
  - Biquad süzgeçlerde denormal koruması, kompresör eşik altında gereksiz log/exp atlama ve Soundpad çözücüsünde yeniden kullanılabilir `SampleBuffer`
  - Harici telemetri deposu (`telemetryStore`) ve CSS renk önbelleği sayesinde saniyede 20 kez tam arayüz yeniden çizimi ortadan kaldırıldı; LED ölçerler ve spektrum analizörü yüksek DPI kanvasa taşındı
  - Arka planda CPU izleyici yalnızca overlay CPU göstergesi açıkken çalışır; overlay ve Soundpad yoklama aralıkları duruma göre uyarlanır
- **Hata Düzeltmeleri**:
  - Otomatik profil değiştiricinin uygulama sistem tepsisine küçültüldüğünde de çalışması sağlandı
  - USB ses cihazlarının Windows dizin numarası değiştiğinde cihazın adına göre otomatik eşleşme eklendi
  - Ekolayzer sürükleme sınırlandırması (±18 dB / 20 Hz–20 kHz) ve fare tekerleğiyle Q ayarlarken sayfa kayması düzeltildi
  - Soundpad'de düzenleyici kapanırken/Enter'da isim kaydı, kısayol tuşlarının gereksiz yere yeniden kaydedilmesi ve klip başlangıç çıtırtısı (64 örnek yumuşak giriş) giderildi
  - Kurulum sihirbazı `Esc` dinleyici sızıntısı, döner düğme SVG gradient kimlik çakışması, atomik profil dosyası yazımı ve çıkışta WASAPI akışlarının temiz kapatılması sağlandı

## 0.9.5
- Yeni: açılış animasyonu (logo, yayılan halkalar, yükleme çubuğu)
- Yeni: "Motoru başlat" düğmesinde dönen yükleme göstergesi, açılınca parlama ve üst çubukta ışık geçişi
- Hareket azaltma ayarı açık olan sistemlerde animasyonlar kapanır

## 0.9.4
- Yeni: genel "Mikrofonu sustur" kısayolu (Soundpad sayfasının altından atanır); oyun veya başka uygulama açıkken de çalışır
- Performans: pencere tepsiye küçültüldüğünde veya gizlendiğinde ölçer, Soundpad ve otomatik profil yoklamaları durur
- Performans: ölçer zamanlayıcısı artık her ayar değişikliğinde yeniden kurulmuyor
- Düzeltme: profil ve kurulum sihirbazı pencereleri Esc tuşuyla kapanıyor

## 0.9.3
- Pro sürümü kaldırıldı: tek uygulama, tüm özellikler herkeste (ekolayzer, otomatik profil, ölçerler)
- Yeni: Soundpad. Üst çubuktaki Stüdyo / Soundpad sekmesiyle ayrı bir panel olarak açılır
- Soundpad: ses dosyası ekleme (diyalog veya sürükle-bırak), pad başına ses seviyesi, renk, döngü ve kısayol tuşu
- Soundpad: sesler sanal mikrofona karışır; "Kulaklıktan da dinle" ile kendi kulaklığında duyabilirsin; "Hepsini durdur" ve genel durdurma tuşu
- Yeni üst çubuk: modern özel başlık çubuğu, sekmeler, profil seçici, kaydet/sıfırla/bypass düğmeleri, pencere denetimleri
- Overlay: boyutlandırma hataları giderildi, renkler yeni palete uyduruldu, çok monitörlü ve yüksek DPI konumlandırma düzeltildi
- Pencere: ekran küçükse açılışta sığdırılır, arayüz pencereye göre otomatik ölçeklenir (en az 820×540)
- Renk tutarsızlıkları giderildi: yeşil, kırmızı, sarı ve mavi tonları tüm uygulamada aynı palete bağlandı

## 0.9.2
- Standart sürümün arayüzü Pro ile aynı tasarıma geçti: grafit ve şampanya palet, döner düğmeler, sinyal yolu, LED ölçerler
- Standart sürüm: Pro'daki detaylı ekolayzer (canlı analiz, hazır ayarlar) ve uygulama bazlı otomatik profil artık standart sürümde de var
- Pencere boyutu 1100×700 oldu
- Pro: ekolayzer baştan yapıldı ve sinyal yolunda 3. sıraya alındı (yeni varsayılan sıra: ekolayzer, gate, de-esser...)
- Pro ekolayzer: canlı frekans analizörü (FFT), boş alana çift tıklayarak band ekleme, sağ tıkla silme, band bilgi göstergesi, Q aralığı 18'e çıktı
- Pro ekolayzer: 19 hazır ayar (ses netliği, yayın sesi, podcast, erkek ve kadın ses, boğuk mikrofonu açma, elektrik uğultusu, telefon ve daha fazlası) ve "Etki" ayarı ile hazır ayarın şiddetini değiştirme
- Pro: pencere ve arayüz küçültüldü (1100×700, en az 980×620); uygulama açıldığında ekolayzer seçili gelir
- Pro arayüzü yumuşak, premium bir görünüme taşındı: grafit zemin, şampanya vurgu, DM Sans yazı tipi
- Pro: kaydırıcıların yerini döner düğmeler aldı (sürükle, tekerlek, ok tuşları; çift tıklayınca varsayılan; Shift ile ince ayar)
- Pro: bölmeli LED ölçerler, kompresör için canlı transfer eğrisi, sinyal yolu görünümünde zincir
- Pro logosu, simgeleri, kurulum görselleri ve site görselleri yeni palete göre yenilendi

## 0.9.1
- Boveya Audio Pro arayüzü baştan tasarlandı: stüdyo düzeni (sinyal zinciri, modül editörü, ölçerler), yeni Pro logosu
- Pro: dokuz modülün sırası sürükle-bırak ile serbestçe değiştirilebilir (limiter her zaman sonda kalır)
- Pro: etkileşimli 10 bantlı ekolayzer; çan, raf, notch, high-pass ve low-pass türleri
- Pro: yeni modüller exciter ve eko; sıcaklık için dört mod; oda efektine pre-delay
- Pro: gate hold ve range, kompresör knee ve paralel karışım, de-esser bant genişliği, limiter knee, faz çevirme
- Pro: tepe tutmalı ölçerler, çok bantlı kazanç azaltma göstergesi, geri al ve yinele, A/B karşılaştırma
- Pro kurulum sihirbazı için özel kurulum görselleri


## 0.9.0
- Boveya Audio Pro eklendi: ayrı uygulama, ayrı simge, ayrı ayar ve profil klasörü
- Pro modülleri: çok bantlı kompresör (3 bant), sıcaklık (saturation) ve oda efekti
- Pro: uygulama bazlı otomatik profil; öndeki uygulamaya göre profil kendiliğinden değişir
- Web sitesi ana sayfa olarak yeniden tasarlandı; kullanım kılavuzu ayrı sayfaya taşındı
- Depo adı BoveyaAudio olarak güncellendi

## 0.8.3
- Uygulama adı Boveya Audio olarak güncellendi; logo, simgeler ve ekran görüntüleri yenilendi
- Kulaklık sekmesi kaldırıldı; uygulama yalnızca mikrofon işlemeye odaklanır
- Windows kurulum sihirbazı özelleştirildi: marka görselleri, Türkçe ve İngilizce dil desteği, Başlat menüsü klasörü
- Uygulama içi metinler, hata mesajları ve belgeler gözden geçirildi
- Web sitesi sadeleştirildi ve farklı ekran boyutlarına uyarlandı
- Kaynak koddan kurulum betiği `KURULUM.bat` olarak yeniden adlandırıldı

## 0.8.2
- Motor çalışırken sekmeler arası geçişte oluşan takılma giderildi
- Cihaz adları Windows'ta görüntülendiği şekliyle gösterilir
- Varsayılan pencere boyutu 980×720 olarak güncellendi

## 0.8.0
- İlk açılışta kurulum sihirbazı eklendi
- Sanal mikrofon sürücüsü için uygulama içi kurulum eklendi

## 0.7.0
- Yapay zekâ gürültü engelleme (RNNoise) eklendi
- Ses işleme performansı iyileştirildi

## 0.6.x
- Ekolayzer, De-Esser, kompresör ve limiter iyileştirmeleri
- Ortam ölçümü, ekran göstergesi, sistem tepsisi ve kayıtlı profiller
