# FitPass — Spor Salonu Turnike & Akıllı QR Geçiş Sistemi

<!-- Created by 11hopem (11 Hopem Software Ltd. Şti.) -->
<p align="center">
  <img src="assets/logo.svg" width="160" alt="FitPass Logo" />
</p>

FitPass; spor salonları, fitness stüdyoları ve spor merkezleri için tasarlanmış; kapı/turnike QR okutma, donanım röle tetikleme, gerçek zamanlı misafir yakalama ve üyelik/aidat takip platformudur.

---

## 🚀 Temel Yetenekler
- 🚪 **Akıllı QR Turnike Geçişi:** Kapıda veya turnikede bulunan QR kodu telefonla tarama ve otomatik geçiş onayı.
- ⚡ **Donanım Köprüsü (Turnike Röle Tetikleme):** IP/Wi-Fi röle (ESP32 / Shelly / LAN Relay) veya USB kuru kontak üzerinden 500ms darbe ile turnikeyi açma.
- 🔔 **Canlı Misafir Yakalama (Real-Time Lead Alert):** Kayıtsız biri kapıdaki QR'ı okuttuğu anda resepsiyon ekranında anında sesli ve görsel bildirim belirir.
- 💳 **Üyelik & Ödeme Takibi:** Süresi dolan veya aidatı ödenmemiş üyelerin turnikede otomatik blokajı ve resepsiyona yönlendirilmesi.
- 📊 **Gerçek Zamanlı Resepsiyon & Yönetici Paneli:** İçerideki aktif sporcu sayısı, günlük giriş-çıkış istatistikleri ve tek tıkla acil kapı açma modu.

---

## 🛠️ Mimari ve Donanım Şeması
```text
[Müşteri / Telefon Kamerası]
        │
        ▼ (QR Tara: https://fitpass.gym/gate/1)
[FitPass Gate Service]
        ├── Kayıtlı & Aidat Ödenmiş? ──> [EVET] ──> [IP Röle: OPEN (500ms)] ──> [Turnike Açılır] ✅
        │                                                  │
        │                                                  ▼
        │                                        [Canlı Yönetici Paneli] ("Ahmet Y. Giriş Yaptı")
        │
        └── Kayıtsız / Yeni Misafir? ──> [HAYIR] ─> [Turnike Kapalı Kalır] ❌
                                                           │
                                                           ▼
                                                 [Canlı Yönetici Paneli] ("🚨 Kapıda Kayıtsız Misafir!")
                                                 [Müşteri Telefonu: Hızlı Kayıt & Tanıtım Formu]
```

---

## 📦 Kurulum ve Çalıştırma
```bash
# Bağımlılıkları yükle
npm install

# Statik analiz ve linting (Kural 20)
npm run lint

# Otomatik testleri koştur (Kural 8)
npm test
```

---

## ⚖️ Telif Hakkı ve Lisans
Created by **11hopem (11 Hopem Software Ltd. Şti.)**  
Copyright (c) 2026 11hopem. All rights reserved.
