# FitPass Gym Turnstile & Smart Access Control (Spor Salonu Turnike Sistemi)

Bu doküman, FitPass Spor Salonu Akıllı QR Geçiş, Turnike Tetikleme, Canlı Misafir ve Üyelik Takip Sistemi projesinin mimarisini, donanım entegrasyon prensiplerini ve geliştirme standartlarını belirler.

---

## 1. Proje Özeti ve Amacı
- **Proje:** FitPass Smart Access & Turnstile Engine (`gym-turnike-sistemi`)
- **İşlev:**
  - Kapıda duvarda veya turnike ekranında bulunan QR kodun üyeler veya misafirler tarafından taranması.
  - Kayıtlı ve aidatı ödenmiş üyeler için turnike rölesinin otomatik tetiklenerek geçişe izin verilmesi.
  - Aidatı gecikmiş veya paketi bitmiş üyelerin geçişinin engellenmesi ve yönetici ekranına uyarı düşmesi.
  - **Kayıtsız Misafirler:** Kapıda QR okutan kayıtsız ziyaretçilerin anında resepsiyon ekranında canlı (real-time WebSocket/SSE) bildirim olarak belirmesi ve hızlı kayıt/tanıtım formunun açılması.
  - Yönetici ve resepsiyon için gerçek zamanlı canlı izleme, üye ödeme takibi, turnike manuel açma ve denetim logları.

---

## 2. Donanım ve Turnike Entegrasyon Mimarisi (Hardware Bridge)
- **Turnike Tetik Mantığı:**
  - Turnikeler ve manyetik kilitler "Kuru Kontak" (Dry Contact NO/COM) sinyali ile çalışır.
  - Röle 500 milisaniye (0.5 sn) süreyle kapatılıp açıldığında turnike mekanizması 1 turluk dönüşe izin verir.
- **Röle Seçenekleri:**
  - **Seçenek 1 (IP / Wi-Fi Röle - Önerilen):** ESP32, Shelly 1 veya KMtronic LAN Relay (HTTP REST API / MQTT üzerinden güvenli tetikleme).
  - **Seçenek 2 (USB / RS485 Röle Modülü):** Resepsiyon bilgisayarına USB ile bağlı röle kartı (Lokal Node.js / Python daemon köprüsü).
  - **Seçenek 3 (Turnike Üstü Sabit Barkod/QR Okuyucu):** Wiegand 26/34 veya TCP/IP çıkışlı endüstriyel 2D okuyucu.

---

## 3. Yazılım Mimarisi ve Ekosistem
- **İstemci (Müşteri & Misafir):**
  - **Web / PWA (Hafif ve Sıfır Sürtünme):** Kapıdaki QR okutulduğunda mobil tarayıcıda açılan sub-second hızlı web karşılama ekranı. App Store indirme zorunluluğu olmadan hem üye girişi hem kayıtsız misafir kaydı sağlar.
  - **Native Mobil Uygulama (Gelişmiş Deneyim):** iOS (SwiftUI) ve Android (Jetpack Compose) ile dinamik TOTP tabanlı dönen güvenli QR ve üyelik kartı.
- **Yönetici & Resepsiyon Paneli:**
  - **Real-Time Web Dashboard:** WebSocket / SSE tabanlı, saniyenin onda biri hızında canlı ziyaretçi kartları, ödeme durumu göstergeleri ve manuel turnike açma butonu.
- **Backend & Servis Katmanı:**
  - Node.js ESM veya modern Swift/Go API servisi.
  - Kriptografik token yönetimi, salted password hashing ve Kural 21 uyumlu güvenlik.

---

## 4. Bağlayıcı Standartlar
- **Dil:** Kaynak kodları %100 İngilizce, arayüz metinleri Türkçe.
- **İmza:** Tüm kaynak kodlarının başında `Created by 11hopem (11 Hopem Software Ltd. Şti.)` bloğu yer alacaktır.
- **Test ve Kalite:** Sıfır test edilmemiş kod; `npm test` ile %100 test başarısı.
- **Linting:** Sıfır lint hatası (`npm run lint`).
- **Veri Yedekleme:** Canlıya çıkışlarda otomatik snapshot yedekleme motoru (Kural 17).
