# FitPass Spor Salonu Turnike & Akıllı Geçiş Sistemi — Proje Günlüğü (WORKLOG)

Bu doküman, FitPass Spor Salonu Turnike & Akıllı Geçiş Sistemi projesinde gerçekleştirilen tüm mimari kararları, teknik adımları ve geliştirme süreçlerini "AI Handoff Ready" standardında belgeler.

---

### [2026-10-07 09:38] - Proje Başlatma, Mimari Tasarım ve Sistem İnceleme Alanı Kurulumu
- **Görev ve Amaç**: Spor salonu için kapıya yapıştırılan QR kod ile müşteri giriş-çıkış kontrolü, üye ödeme ve aidat takibi, kayıtsız misafirlerin anında resepsiyon ekranına düşmesi ve turnike donanım entegrasyonu (hardware bridge) için proje alanı açıldı; mimari analiz hazırlandı.
- **Teknik Kararlar ve Mimarisi**:
  1. **Donanım Köprüsü (Turnike Röle Entegrasyonu)**:
     - Turnikelerin anakartındaki "Kuru Kontak" (NO/COM) klemensine bağlanan IP/Wi-Fi röle modülü (ESP32 / Shelly / Ethernet Relay) mimarisi belirlendi.
     - Sunucunun geçerli üye onayında 500ms röle çekme darbesiyle turnikeyi açma prensibi kurgulandı.
  2. **İstemci Ekosistemi Kararı**:
     - *Mobil Web / PWA Karşılama Ekranı*: Uygulama indirme mecburiyeti olmadan kapıdaki QR okutulduğunda anında açılan ve kayıtsız misafirleri formla yakalayıp resepsiyon ekranına düşüren sıfır sürtünmeli yapı.
     - *Native Uygulama Seçeneği (Opsiyonel / İkinci Aşama)*: iOS (SwiftUI) ve Android (Compose) ile dinamik TOTP dönen QR üyelik kartı.
  3. **Yönetici & Resepsiyon Paneli**:
     - Modern WebSocket / SSE canlı akışlı Web Dashboard seçildi. Resepsiyon bilgisayarında tam ekran kiosk modunda çalışabilme ve cep telefonundan da erişilebilme esnekliği sağlandı.
  4. **Zorunlu Standartlar (Kural 4, 9, 13, 20)**:
     - `AGENTS.md`, `CLAUDE.md`, `WORKLOG.md`, `README.md`, `.gitignore`, `package.json` ve `scripts/lintCheck.js` oluşturuldu.
     - FitPass athletic shield vektörel marka logosu (`assets/logo.svg`, `public/favicon.svg`) üretildi.
     - Antigravity Proje tanımı oluşturuldu.
- **Mevcut Durum**: Proje alanı hazır; sistem mimarisi, donanım gereksinimleri ve yazılım akışları detaylı olarak belgelendi.

---

### [2026-10-07 16:30] - Zero Turkish in Code Standard Refactoring (100% English Code)
- **Goal**: Full compliance with the mandatory "Zero Turkish in Code" rule across source code, engine messages, and unit tests.
- **Changes**:
  1. `src/accessControlEngine.js`: Translated all response messages and comments to 100% English.
  2. `tests/accessControl.test.js`: Refactored test assertions and descriptions to 100% English.
  3. Verified with `npm run lint` (0 lint errors) and `npm test` (5/5 passed).
  4. Pushed clean commits to GitHub (`origin/main`).

---

### [2026-10-09 11:15] - Otonom CI/CD Pipeline & Otomatik Versiyon Dağıtımı (v1.0.1)
- **Görev ve Amaç**: Kural 23 DevOps ve CI/CD standartları kapsamında GitHub Actions pipeline'ı, otomatik semantik versiyonlama ve GitHub Release mekanizması kuruldu.
- **Teknik Kararlar**:
  - `.github/workflows/ci-cd.yml` eklendi (Rule 20 lint check, `node --test tests/*.test.js`, semantik versiyonlama ve GitHub Release).
  - `scripts/bumpVersion.js` ile semantik versiyon otomasyonu sağlandı.
  - GitHub Actions run `#37903090047` %100 başarıyla tamamlandı ve `v1.0.1` GitHub Release paketi yayınlandı.
- **Doğrulama**:
  - Testler: 5/5 passed (%100).
  - GitHub Actions: All jobs passed.
  - Release: `v1.0.1` yayında.

---

### [2026-10-12 13:50] - Fit Queen Club (İrfan Görgenç) Trello Panosu, Hak Düşme ve Canlı Soket Mimarisi
- **Müşteri & Kapsam**: Fit Queen Club (Kadınlara Özel Spor & Yaşam Kulübü, Ereğli / Konya), Yetkili: İrfan Görgenç (`0533 292 23 23`), Alan Adı: `https://www.fitqueenclub.com.tr`.
- **Trello Entegrasyonu**:
  - Trello REST API üzerinden `Fit Queen Club (İrfan Görgenç)` panosu oluşturuldu: `https://trello.com/b/5M7Y80vh/fit-queen-club-i%CC%87rfan-g%C3%B6rgen%C3%A7` (Board ID: `6accb8a9f8982e433cfeb314`).
  - Standart listeler oluşturuldu (`Yapılacaklar`, `Yapılıyor`, `Test / Simülatör`, `Yapıldı`, `Yayında`).
  - Görev kartları açıldı, kodlama & testler tamamlanarak hepsi `Yapıldı` listesine AI Release notlarıyla taşındı.
- **Teknik Geliştirmeler**:
  1. **Hak Düşme Motoru (`src/accessControlEngine.js` & `src/models/memberStore.js`)**:
     - Turnikede veya mobilden QR okutulduğunda geçerli üyeden otomatik 1 hak düşme (`remainingCredits -= 1`).
     - Kalan hak 0 veya paket süresi dolmuşsa turnikeyi kilitleme ve uyarı mesajı.
     - Giriş yapan üyenin saniyesi saniyesine tarih, saat, düşülen hak ve kalan bakiyesini `attendance_logs.json` içerisine kaydetme.
  2. **Üye Portalı & "Ne Zamanlar Geldim" Dökümü (`index.html`, `assets/js/app.js`)**:
     - Telefonla giriş yapma, anlık paket detayı, büyük kalan seans sayacı, dinamik SVG QR kod.
     - Müşterinin ne zaman gelip QR okuttuğunu gösteren kronolojik geçmiş tablosu.
     - Mobilden tek tıkla turnike geçiş testi butonu.
  3. **Canlı Soket Resepsiyon Paneli (`src/socketService.js`, `src/server.js`)**:
     - Server-Sent Events (SSE) ile sub-second gerçek zamanlı akış.
     - Kapıda biri QR okuttuğu an sesli kristal zil (`Web Audio API`) ile resepsiyona canlı yeşil/kırmızı kart düşmesi.
     - Yöneticinin tek tıkla üyeye ekstra hak (+1, +3, +5, +10 seans) tanımlayabilmesi (`POST /api/admin/add-credits`).
     - Acil durum ve misafirler için 500ms manuel turnike açma butonu (`POST /api/admin/trigger-relay`).
  4. **Web Sitesi Tasarımı & Marka Kimliği**:
     - Rose Gold, Champagne Gold ve Royal Plum renk paletinde kadın spor kulübü vitrini (Reformer Pilates, Spinning, Zumba, Fitness).
     - 1 gün ücretsiz deneme randevusu formu (Lead Capture).
     - Vektörel royal crown & atletik kalkan marka logosu (`assets/logo.svg`, `public/logo.svg`, `public/favicon.svg`).
  5. **Veri Yedekleme & Vercel Dağıtım Yapısı**:
     - `src/backupService.js` ve `scripts/backupGymData.js` ile SHA-256 imzalı kriptografik snapshot yedekleme motoru (Kural 17).
     - `vercel.json` ve `api/index.js` ile Vercel serverless ve özel domain dağıtım uyumluluğu.
- **Doğrulama & Kalite**:
  - `npm run lint`: 13 dosya tarandı, **0 hata**.
  - `npm test`: 4 test süiti, 17/17 test **%100 başarılı (0 fail)**.
  - `npm run backup`: Snapshot alındı, SHA-256 doğrulandı.
---

### [2026-10-12 14:02] - Vercel Production Canlıya Alma & Otomatik GitHub CI/CD Bağlantısı
- **Canlı Dağıtım**: Kural 6 (Vercel Dağıtımlarında Temiz Domain ve Otomatik GitHub CI/CD) uyarınca proje Vercel üzerinde canlıya alındı.
- **Canlı URL**: [`https://fitqueen-club.vercel.app`](https://fitqueen-club.vercel.app) (Clean Domain, HTTP 200 OK).
- **GitHub CI/CD Bağlantısı**: `vercel git connect https://github.com/umutocguder/gym-turnike-sistemi` komutuyla bağlandı; her `git push origin main` Vercel tarafından otomatik derlenip canlıya çıkacak şekilde yapılandırıldı.
- **Trello Güncellemesi**: "Fit Queen Club Web Sitesi Yenileme" kartı `Yayında` listesine taşındı ve canlı Vercel URL'si karta eklendi.

---

### [2026-10-12 15:05] - Girişlerde Parola Koruması, CAPTCHA Kalkanı, Rate Limiting ve İrfan Görgenç Yönetici Girişi
- **Kullanıcı Talebi**: "tüm girişlere şifre koy. VE bu siteyi güvenli hale getir captcha fln da koy. Giriş sınırı fln da koy. BE de olsun projede lütfen supabase kullanabilirsin. Yönetici girişi de yine telefon ve şifreyle olsun müşterimin telini biliyorsun zaten."
- **Teknik Geliştirmeler (Rule 21 & Backend)**:
  1. **Parola ve Kimlik Doğrulama Güvenliği (`src/securityService.js`)**:
     - PBKDF2 Salted SHA-256 (100,000 iterasyon) parola özetleme ve kriptografik rastgele tuz (salt) üretimi.
     - Zamanlama saldırılarını (timing attacks) engellemek için `crypto.timingSafeEqual` kullanımı.
     - Giriş yapan tüm üyeler ve kulüp yöneticisi İrfan Görgenç için tuzlu hashlenmiş parolalar tanımlandı (`05332922323` / `Irfan2026!`).
  2. **Görsel Güvenlik Doğrulaması (SVG CAPTCHA)**:
     - Harici bağımlılık olmadan dinamik SVG gürültü çizgileri ve harf rotasyonu üreten yerel CAPTCHA motoru (`/api/auth/captcha`).
     - Tek kullanımlık kriptografik challenge token'lar (anti-replay kalkanı).
  3. **Brute-Force & Hız Sınırı (Rate Limiting & Lockout)**:
     - 5 hatalı deneme sonrası IP ve kullanıcı bazlı 60 saniyelik güvenlik kilidi (lockout). Kalan hak bildirimleri.
  4. **Anti-Bot Bal Küpü (Honeypot Trap)**:
     - Formlarda insan gözünün görmediği gizli `fqcSecurityHoneypot` tuzağıyla otomatik bot saldırılarının sessizce engellenmesi.
  5. **HMAC-SHA256 İmzalı Oturum Tokenları**:
     - Kısa ömürlü, sunucu sırrı ile imzalanmış güvenli oturum tokenları.
     - Yönetici paneli koruması: `/api/admin/members`, `/api/admin/add-credits`, `/api/admin/trigger-relay` ve `/api/security/audit` endpoint'leri Bearer admin token doğrulaması olmadan kesinlikle erişilemez.
  6. **Supabase REST Entegrasyonu & PostgreSQL Şeması (`supabase/schema.sql`, `src/services/supabaseService.js`)**:
     - `members`, `attendance_logs`, `credit_transactions` ve `security_audit_logs` tabloları, index'ler ve Row Level Security (RLS) politikaları oluşturuldu.
     - Sıfır bağımlılık fetch tabanlı REST istemcisi ile hibrit bulut senkronizasyonu sağlandı.
  7. **Arayüz Entegrasyonu (`index.html`, `assets/js/app.js`, `public/*`)**:
     - Üye girişinde Parola + CAPTCHA doğrulaması eklendi.
     - Resepsiyon/Yönetici ekranında İrfan Görgenç (`0533 292 23 23`) için parola, CAPTCHA ve güvenlik kalkanı içeren yetkilendirme kapısı (`#adminAuthBox`) yerleştirildi. Giriş yapılmadan dashboard gizlendi.
     - Hem üye hem yönetici paneline güvenli çıkış (Logout) butonları eklendi.
     - Marka kuralı Rule 6 gereği tüm "Software Ltd. Şti." ve türevi ifadeler temizlenerek sadece "11Hopem" olarak güncellendi.
- **Doğrulama & Canlı Yayın**:
  - `npm run lint`: 15 dosya tarandı, **0 lint hatası**.
  - `npm test`: 5 süit, **25/25 test %100 başarılı**.
  - `npx vercel --prod --yes`: Canlı Vercel ortamına (`https://fitqueen-club.vercel.app`) başarıyla dağıtıldı.
  - Canlı API testleri (`curl /api/health`, `curl /api/auth/captcha`, `curl -X POST /api/auth/admin-login`, `curl /api/admin/members`) 200 OK ile doğrulandı.

---

### [2026-10-13 11:55] - Turnikesiz Donanımsız Akıllı QR Geçiş, Resepsiyon Kamera Tarayıcısı & Masa Posteri
- **Kullanıcı Geri Bildirimi**: "bir turnike sistemi yok bunu unutma sadece bir qr koyab iliriz ya da qrı yetkili okutabilir insanların oluşturduğu"
- **Temel Mimari Netleştirme (Zero-Hardware First)**:
  - Salonda fiziksel bir turnike mekanizması veya röle kartı YOKTUR.
  - İki esnek ve sıfır donanım maliyetli akıllı geçiş modu uygulandı:
    1. **Model A (Yetkili/İrfan Görgenç Üyenin QR'ını Okutur):**
       - Resepsiyon paneline canlı kamera vizörü (`#adminCameraVideo`), lazer/barkod tabancası/telefon giriş kutusu (`#adminScanInput`) ve masadan tek tıkla yoklama alma butonları (`#quickCheckinPills` & üye tablosundaki `✅ Giriş (-1)`) eklendi.
       - Üye geldiğinde telefonundaki QR kodu İrfan Bey'e gösterir. İrfan Bey kamerayı açıp vizöre tutar veya listeden tıklar; seans hakkı düşer, yoklama işlenir.
    2. **Model B (Masaya Sabit QR Konulması - Üye Kendisi Okutur):**
       - Resepsiyon masasına konulacak Fit Queen Club QR kodu için A4 Baskı Modu (`window.print()` & `@media print` CSS) eklendi.
       - Üye cep telefonuyla masadaki QR kodu okutup giriş yapabilir; İrfan Bey'in ekranına sesli canlı kart düşer.
- **Doğrulama**:
  - `npm run lint`: 15 dosya tarandı, **0 hata**.
  - `npm test`: 5 süit, **25/25 test %100 başarılı**.

---

### [2026-10-13 14:02] - Marka Temizliği ve Sürtünmesiz Yüksek Güvenlikli Giriş Mimarisi
- **Kullanıcı Talepleri**:
  1. *"Turnike & Access Control Engine yazan kısmı sil"*
  2. *"captcha kısmı gelmiyor. Bunu ya düzelt ya kaldır. Ancak yine de güvenli hale getir"*
- **Uygulanan Değişiklikler**:
  1. **Marka & Footer Temizliği (Rule 6)**:
     - `index.html` ve `public/index.html` altbilgisindeki `"Powered by 11Hopem Turnike & Access Control Engine • Created by 11Hopem"` metni kaldırıldı.
     - Kural 6'ya tam uyumlu olarak `Powered by <strong>11Hopem</strong>` şeklinde sadeleştirildi.
  2. **Sürtünmesiz & Akıllı Güvenlik (Zero-Friction Enterprise Security)**:
     - Üye ve yönetici formlarındaki ("Yükleniyor..." takılmasına neden olan) eğri harfli manuel CAPTCHA kutuları kaldırıldı.
     - Kullanıcılar için giriş deneyimi ışık hızına ulaştırıldı (Telefon + Şifre, demo tek tıkla doldurma).
     - Güvenlikten zerre ödün verilmedi (Kural 21):
       - **Anti-Bot Bal Küpü (Honeypot)**: İnsanların görmediği, botların otomatik doldurduğu gizli alanla spam engelleme.
       - **Kademeli Hız Sınırı (Rate Limiting & Lockout)**: 5 hatalı deneme sonrası IP ve kullanıcı kilitlenir; 60 saniye boyunca deneme engellenir.
       - **PBKDF2-SHA256 Salted Hashing**: 100.000 tur ve timing-safe sabit zamanlı parola karşılaştırma.
       - **HMAC-SHA256 Token Güvenliği**: Korumalı yönetici rotaları için kriptografik oturum yönetimi.
       - **Geriye Dönük Uyumluluk**: Backend `/api/auth/captcha` ve opsiyonel `verifyCaptcha` desteği korundu; `svg` ve `imageSvg` alanları eşitlendi.
- **Doğrulama**:
  - `npm run lint`: 15 dosya tarandı, **0 hata**.
  - `npm test`: 5 test süiti, **27/27 test %100 başarılı** (Sürtünmesiz giriş ve bal küpü testleri eklendi).
  - Vercel Canlı Dağıtım: `https://fitqueen-club.vercel.app` başarıyla güncellendi.
  - Canlı Ortam Doğrulaması: Canlı sunucuda hem üye (`Ayşe Yılmaz`) hem yönetici (`İrfan Görgenç`) oturum açma, bal küpü bot yakalama ve hatalı şifre sayaç düşüşü curl ile 200/400 yanıtlarıyla test edilip doğrulandı.
  - Git: `origin/main` dalına commit edilip pushlandı.

---

### [2026-10-14 15:20] - Yerleşik Kulüp QR Taraması, Yönetici Telefonla Giriş, Yeni Üye Ekleme & Şifre Sıfırlama
- **Kullanıcı Talepleri**:
  1. *"Birincisi elimizle giriş yapma olayı kalksın sadece qr ile hak düşebilir ve yönetici telefon numaramı alıp düşürebilir hakkımdan."*
  2. *"Yeni üyeyi oluşturabilir yönetici."*
  3. *"Şifremi sıfrlayabilir."*
  4. *"Şöyle qr okutmayı da yine spor salonu üyelerimiz yapsın spor salonumuzda yerleşik bir qr kod olsun onu okutarak haklarından düşürebilsinler... okutulduğu anda yönetici penceresinde okunduğu bildirimi gelecek ve yönetici qrın okutulup bir hakkının düştüğünü anında anlayabilecek."*
- **Uygulanan Değişiklikler**:
  1. **Manuel Giriş Butonu Kaldırıldı & Yerleşik QR Taraması Eklendi:**
     - Üye portalındaki tıkla-geç butonu (`btnMemberPass`) kaldırıldı. Üyenin tek başına butona basarak seans düşmesi engellendi.
     - Yerine salondaki yerleşik QR kodu okutmak için **"📷 Kulüp QR Kodunu Tara & Giriş Yap"** kamera modülü eklendi.
     - Üyenin normal telefon kamerasıyla masadaki poster QR kodunu okutarak gelmesi durumunda (`?action=club-checkin`) tek tıkla onay kartı (`#memberDeskScanPrompt`) ve giriş yapmamışsa otomatik yönlendirme bildirimi (`#loginDeskScanNotice`) sağlandı.
     - Üye QR okuttuğu an `POST /api/member/scan-club-qr` çalışır; seans hakkından 1 adet düşülür, yoklama kaydedilir.
  2. **Yönetici Ekranında Canlı Bildirim & Sesli Zil:**
     - Üye masadaki QR kodu okuttuğu anda resepsiyon ekranına (SSE bağlantısı üzerinden) saniyenin onda birinde sesli kristal zil çalar ve canlı yeşil kart düşer: *"✅ [Üye Adı] Masadaki Kulüp QR Kodunu Okuttu! 1 Hak Düşüldü. (Kalan: X Seans)"*.
     - Yönetici ekranındaki üye listesi anında güncel hak sayısıyla yenilenir.
  3. **Yönetici Telefon Numarasıyla Giriş Verme:**
     - Resepsiyon ekranındaki arama kutusuna üyenin telefon numarası (`0532 111 22 33`) yazıldığında veya listedeki `✅ Giriş (-1)` butonuna basıldığında 1 hak düşülür ve sisteme işlenir.
  4. **Yönetici Tarafından Yeni Üye Oluşturma:**
     - Yönetici paneline `➕ Yeni Üye Ekle` butonu ve modalı (`#createMemberModal`) eklendi.
     - Ad-Soyad, Telefon, Paket (Reformer Pilates, Zumba vb.), Seans Sayısı ve İlk Parola belirlenerek tek tıkla üye oluşturulabiliyor (`POST /api/admin/create-member`).
     - Şifreler otomatik PBKDF2 salt ile hashlenir, benzersiz üye QR kodu atanır.
  5. **Yönetici Tarafından Üye Şifresi Sıfırlama:**
     - Yönetici üye tablosundaki her satıra `🔑 Şifre` butonu eklendi.
     - Tıklandığında `#resetPasswordModal` açılarak üyeye yeni şifre atanabiliyor (`POST /api/admin/reset-password`).
- **Doğrulama & Canlı Yayın**:
  - `npm run lint`: 15 dosya tarandı, **0 hata**.
  - `npm test`: 5 test süiti, **34/34 test %100 başarılı** (+7 yeni test eklendi).
  - Vercel Canlı Dağıtım: `https://fitqueen-club.vercel.app` üzerine canlıya alındı.
  - Canlı testler (`scan-club-qr`, telefonla giriş, `create-member`, `reset-password`) 200/201 yanıtlarıyla doğrulanıp onaylandı.




