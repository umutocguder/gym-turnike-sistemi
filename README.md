<!-- Created by 11Hopem -->
# Fit Queen Club — Turnike ve Hak Takibi

Ereğli'deki kadınlara özel spor kulübü için web sitesi, üye sayfası ve resepsiyon ekranı. Müşteri İrfan Görgenç.

- **Site:** https://www.fitqueenclub.com.tr
- **Taslak:** https://gym.11hopem.com
- **Teknoloji:** Node.js, dış bağımlılık yok.

## Nasıl çalışır

1. Üye kapıdaki QR kodu okutur (`POST /api/gate/scan`).
2. Hakkı varsa 1 hak düşer ve turnikeye 500 ms açma sinyali gider. Hakkı yoksa turnike açılmaz, resepsiyona uyarı düşer.
3. Giriş aynı anda resepsiyon ekranında görünür ve kaydedilir.

Üye, telefon numarasıyla kalan hakkını ve geçmiş girişlerini görür. Resepsiyon hak ekler ve gerektiğinde kapıyı elle açar. Sitedeki ücretsiz deneme formu da resepsiyon ekranına düşer.

## Çalıştırma

```bash
npm start
npm run lint
npm test
npm run backup   # data/backups/
```

---
Created by [11Hopem](https://11hopem.com) · Copyright (c) 2026 11Hopem. Tüm hakları saklıdır.
