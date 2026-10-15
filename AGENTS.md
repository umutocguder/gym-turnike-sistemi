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

## 2. Çalışma Prensibi & Donanımsız Akıllı QR Mimarisi (Zero-Hardware First)
- **Fiziksel Turnike Donanımı Yoktur:** Salonda pahalı bir turnike mekanizması veya kuru kontak röle kartı bulunmak zorunda DEĞİLDİR. Sistem tamamen akıllı web/mobil QR yoklama motoru olarak çalışır:
  - **Model A (Yetkili/İrfan Görgenç Üyenin QR'ını Okutur):** 
    - Üye telefonundan portala giriş yapar ve ekranda kişisel QR kodu (`FQC-MEMBER-...`) oluşur.
    - Resepsiyonda İrfan Bey, ekranındaki **"📷 Kamerayı Aç (QR Tara)"** butonu ile üyenin ekranını okutur, optik el barkod tabancasıyla okutur veya üye listesinden tek tıkla **"✅ Giriş Ver (-1)"** butonuna basar.
    - Sistem 1 seans hakkını otomatik düşer, yoklama defterine kaydeder, sesli başarı melodisi çalar.
  - **Model B (Masa/Kapı QR - Üye Kendisi Okutur):**
    - Masaya veya duvara Fit Queen Club kulüp QR kodu yapıştırılır (A4 baskı modu mevcuttur).
    - Üye telefonunun kamerasıyla bu QR kodu okuttuğunda otomatik olarak 1 hak düşer ve İrfan Bey'in ekranına sesli canlı kart düşer.
- **İleride Turnike Alınırsa (Geleceğe Hazır Donanım Köprüsü):**
  - Kod tabanındaki `triggerTurnstileRelay` ve `/api/admin/trigger-relay` fonksiyonları 500ms kuru kontak (NO/COM) darbesini destekler; salon ileride fiziksel turnike veya manyetik kapı kilidi taktırırsa ESP32 / Shelly rölesi tek satır kod değiştirmeden sisteme entegre edilebilir.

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
- **İmza:** Tüm kaynak kodlarının başında `Created by 11Hopem` bloğu yer alacaktır.
- **Test ve Kalite:** Sıfır test edilmemiş kod; `npm test` ile %100 test başarısı.
- **Linting:** Sıfır lint hatası (`npm run lint`).
- **Veri Yedekleme:** Canlıya çıkışlarda otomatik snapshot yedekleme motoru (Kural 17).

---

## Git Branch Model — `master` = production, `dev` = UAT  (MANDATORY)

Set by Umut on 2026-10-15. **This overrides any earlier branch or tagging
instruction in this file**, including "auto-bump and tag on every push".

| Branch | Meaning | Rule |
|---|---|---|
| `master` | **Production** — what is live / shipped right now | Never commit directly. Only released code is merged in. |
| `dev` | **UAT** — where development happens; always ahead of or equal to `master` | All work lands here. |

The branch name `main` is not used.

**The agent manages branch switching, commits, merges and tags itself — it does
not ask Umut which branch to work on.**

1. A code change is requested → if on `master`, **switch to `dev` immediately**.
   The change and the commit go to `dev`.
2. Builds and packages are produced from `dev`.
3. The moment it goes live — App Store approval, Vercel production, delivery to
   the client — merge `dev` into `master`.
4. Tag on `master`: `v<version>` (e.g. `v1.0`, `v1.1`). **A tag is only ever
   created for a version that actually shipped.** Never tag on every push.
5. Development continues on `dev`. After the merge, `dev` and `master` are equal.

If a merge conflict appears, stop and tell Umut — do not resolve it alone.

Full rule: `/Users/umut/ai-context/kurallar/git-dal-modeli-master-dev.md`
