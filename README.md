# Fit Queen Club • Akıllı Turnike, Kalan Hak & Canlı Resepsiyon Takip Sistemi

<!-- Created by 11Hopem -->
<!-- Copyright (c) 2026 11hopem. All rights reserved. -->
<!-- Licensed under 11Hopem Proprietary License. -->

<div align="center">
  <img src="public/logo.svg" alt="Fit Queen Club Logo" width="180">
  <br><br>

  [![Build & Test Status](https://img.shields.io/badge/Tests-17%2F17%20Passed%20(100%25)-10b981?style=for-the-badge&logo=node.js&logoColor=white)](tests/)
  [![Code Quality & Lint](https://img.shields.io/badge/Lint-Zero%20Errors%20(Rule%2020)-38bdf8?style=for-the-badge&logo=eslint&logoColor=black)](scripts/lintCheck.js)
  [![Trello Board](https://img.shields.io/badge/Trello-Fit%20Queen%20Club-0079bf?style=for-the-badge&logo=trello&logoColor=white)](https://trello.com/b/5M7Y80vh/fit-queen-club-i%CC%87rfan-g%C3%B6rgen%C3%A7)
  [![Vercel Deployment](https://img.shields.io/badge/Vercel-Production%20Live-white?style=for-the-badge&logo=vercel&logoColor=black)](https://fitqueen-club.vercel.app)
  [![Proprietary License](https://img.shields.io/badge/License-11Hopem%20Proprietary-ff4d8d?style=for-the-badge)](AGENTS.md)

  <p align="center">
    <strong>Konya Ereğli'nin Kadınlara Özel En Seçkin Spor ve Yaşam Kulübü</strong><br>
    Reformer Pilates • Spinning • Zumba • Kadın Fitness • Akıllı QR Turnike Geçişi • Hak Düşme &amp; Canlı Soket Resepsiyonu
  </p>
</div>

---

## 🌐 Proje Künyesi ve Müşteri Bilgileri

| Parametre | Değer / Detay |
|---|---|
| **Kulüp Adı** | **Fit Queen Club** (Kadınlara Özel Spor & Yaşam Kulübü) |
| **Lokasyon** | Ereğli / Konya |
| **İşletme Yetkilisi** | **İrfan Görgenç** |
| **İletişim Telefonu** | **`0533 292 23 23`** |
| **Resmi Web Sitesi** | [https://www.fitqueenclub.com.tr](https://www.fitqueenclub.com.tr) |
| **Instagram** | [@fitqueencluberegli](https://www.instagram.com/fitqueencluberegli/) |
| **Trello Görev Panosu** | [Fit Queen Club Trello Panosu](https://trello.com/b/5M7Y80vh/fit-queen-club-i%CC%87rfan-g%C3%B6rgen%C3%A7) (ID: `6accb8a9f8982e433cfeb314`) |
| **Geliştirici & Altyapı** | **11Hopem Software** (`umutocgdr@gmail.com`) |

---

## ⚡ Temel Yetenekler ve İş Akışı

### 1. 🚪 QR Okutulduğunda Otomatik Hak Düşme Motoru
- Kapıda veya turnikede bulunan QR kod müşteri tarafından okutulduğunda:
  - Sistem üyenin paket türünü (`CREDIT_BASED`) ve kalan seans haklarını kontrol eder.
  - **Kalan Hak > 0:** Sistem bakiyeden **otomatik 1 hak düşer** (`remainingCredits -= 1`).
  - Turnike rölesine **500 ms kuru kontak (NO/COM)** darbesi gönderilerek geçişe izin verilir.
  - Üyenin ne zaman geldiği (tarih, saat, kapı, kalan hak) saniyesiyle veri tabanına loglanır.
  - **Kalan Hak = 0:** Turnike kilitli kalır, ekranda *"Hakkınız kalmamıştır, lütfen resepsiyondan ek hak alınız"* uyarısı belirir ve resepsiyona alarm düşer.

### 2. 📱 Üye Portalı & "Ne Zamanlar Geldim?" Giriş Geçmişi
- Üyeler telefon numaralarıyla portala giriş yapar:
  - Büyük, zarif kalan hak sayacı (Örn: `8 Seans Kalan`).
  - Paket adı ve son geçerlilik tarihi.
  - Kişisel turnike QR kodu.
  - **"Ne Zamanlar Geldim?" Geçmiş Dökümü:** Üyenin salona geldiği tüm girişlerin kronolojik listesi:
    - `12 Ekim 2026, 13:42:15` — 1 Seans Düşüldü — Kalan: 8 Seans (Turnike-1)
    - `10 Ekim 2026, 17:15:00` — 1 Seans Düşüldü — Kalan: 9 Seans (Turnike-1)

### 3. 📡 Canlı Resepsiyon & Yönetici Masası (WebSocket / SSE)
- Resepsiyon bilgisayarında Chrome kiosk modunda çalışan canlı akış:
  - Üye kapıda QR okuttuğu an **saniyenin onda birinde (sub-second)** ekranda belirir.
  - Sentetik kristal zil sesi (`Web Audio API`) ile sesli ikaz verilir.
  - Giriş yapan üyenin adı, paketi, giriş saati ve kalan hak sayısı anında yeşil kart olarak akar.
  - Hakkı bitmiş veya borçlu biri denerse kırmızı alarm çalar.
  - **Ekstra Hak Tanımlama:** Yöneticinin istediği üyeye tek tıkla `+1`, `+3`, `+5`, `+10` veya özel sayıda hak ekleyebilmesi.
  - **Manuel Turnike Açma Butonu:** Acil durumlarda veya misafir geldiğinde uzaktan tek tıkla 500ms kapı açma.

### 4. 👑 Ultra Lüks Kadın Spor Kulübü Web Vitrini
- Rose Gold, Champagne Gold ve Royal Plum renk paletinde modern tasarım.
- Kadınlara özel branşlar: Reformer Pilates, Spinning, Zumba, Fonksiyonel Fitness.
- 1 Gün Ücretsiz Deneme Randevu Formu (Lead Capture — doldurulduğunda resepsiyon ekranına anında düşer).

---

## 🛠️ Mimari ve Akış Şeması

```text
[Üye / Telefon Kamerası]
         │
         ▼ (Kapıdaki QR Okutulur: POST /api/gate/scan)
[Fit Queen Access Engine]
         │
         ├── Kalan Hak > 0? ──> [EVET] ──> [Bakiye: -1 Hak Düşülür]
         │                                       │
         │                                       ├──> [Turnike Rölesi: 500ms AÇILIR] ✅
         │                                       ├──> [Giriş Logu: Tarih/Saat Kaydedilir]
         │                                       └──> [Canlı SSE Soketi] ──> Resepsiyon Ekranı: DİNG! 🔔
         │                                            ("Ayşe Yılmaz Giriş Yaptı • Kalan: 8 Seans")
         │
         └── Kalan Hak = 0? ──> [HAYIR] ──> [Turnike Açılmaz] ❌
                                                 │
                                                 └──> [Canlı SSE Soketi] ──> Resepsiyon Ekranı: ALARM! 🚨
                                                      ("Merve Demir • HAKKI BİTTİ (0 Seans)")
```

---

## 🧪 Testler ve Kod Kalitesi

Proje sıfır dış bağımlılıkla Node.js 18+ yerel test motorunu kullanır.

```bash
# Kod kalite denetimi (Kural 20)
npm run lint

# Otomatik test süiti (Kural 8)
npm test

# Kriptografik snapshot yedekleme (Kural 17)
npm run backup
```

### Test Sonuçları:
- **Toplam Test:** 17 adet test
- **Sonuç:** %100 Başarı (0 hata, 0 atlanan)
- **Kapsam:** Hak düşme mantığı, sıfır bakiye blokajı, giriş logları, yönetici hak yükleme, turnike darbesi, SSE soket yayını ve SHA-256 kriptografik yedek bütünlüğü.

---

## 💾 Veri Yedekleme Motoru (Kural 17)

Her yedeklemede `data/backups/` altına SHA-256 imzalı snapshot çıkarılır:
- `data/backups/gym_backup_YYYY-MM-DDTHH-mm-ss-msZ.json`
- `data/backups/gym_checksums.json` kütüğünde kayıt altına alınır.

---

## ⚖️ Telif Hakkı ve Lisans
Created by **11Hopem (11 Hopem Software Ltd. Şti.)**  
Copyright (c) 2026 11hopem. All rights reserved.
