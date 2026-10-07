# FitPass Spor Salonu Turnike & Akıllı Geçiş Sistemi — Mimari Rehber ve Fikirler

<!-- Created by 11hopem (11 Hopem Software Ltd. Şti.) -->

Bu doküman; kapıya yapıştırılan QR kod ile spor salonu turnike geçişinin, üye aidat kontrolünün, donanım tetiklemesinin ve anlık misafir yakalamanın nasıl çalıştığını, mimari seçeneklerini ve en doğru uygulama stratejilerini açıklar.

---

## 1. Müşteri Tarafı: Mobil App (iOS/Android) mi, Web Sitesi / PWA mi?

| Kriter | Seçenek A: Web Sitesi / PWA (Telefon Kamerasıyla Kapıdaki QR'ı Okutma) | Seçenek B: Native Mobil App (SwiftUI / Jetpack Compose) | Seçenek C: Hibrit Strateji (Önerilen) |
|---|---|---|---|
| **Kayıtsız Ziyaretçi Deneyimi** | 🟢 **Mükemmel (Sıfır Sürtünme):** Ziyaretçi sadece kamerasını açar, QR'ı okutur, anında web sayfası açılır. İndirme engeli yoktur. | 🔴 **Zayıf:** Kapıya gelen kişiye "Önce App Store'a git, uygulamayı indir, üye ol" demek ziyaretçilerin %70'inin vazgeçmesine yol açar. | 🟢 **Mükemmel:** Kayıtsız kişi doğrudan Web formuna düşer; kayıtlı üye isterse Web'den ister App'ten girer. |
| **Kayıtlı Üye Deneyimi** | 🟡 **İyi:** Web sayfasında oturumu açık kalır, kapıda QR okutunca 1 saniyede geçer. | 🟢 **Harika:** Widget, Apple Wallet, bildirimler, antrenman programı tek çatı altında. | 🟢 **Kusursuz:** Web PWA "Ana Ekrana Ekle" ile uygulama gibi ikon olarak durur. |
| **Kurulum Maliyeti & Hız** | 🟢 **Çok Hızlı:** Apple Developer / Google Play hesap onayı beklemeden anında canlıya alınır. | 🔴 **Yavaş:** Mağaza onay süreçleri (1-3 gün) ve iki ayrı kod tabanı. | 🟢 **Kademeli:** Faz 1 Web/PWA, Faz 2 App Store sürümü. |

### ⚠️ Kritik Güvenlik Notu: "Kapıdaki QR'ın Fotoğrafını Çekip Evden Okutma" Hilesi Nasıl Engellenir?
Eğer kapıya sabit bir kağıt/pleksi QR yapıştırırsanız, kurnaz bir üye bu QR'ın fotoğrafını çekip evdeki arkadaşına atabilir. Arkadaşı evden QR linkini açıp turnikeyi uzaktan tetikleyebilir.
**Bunu Engellemenin 3 Yolu:**
1. **Konum Doğrulaması (Geofencing - En Kolay ve Maliyetsiz):** Web sitesi QR okutulduğunda tarayıcıdan anlık konum (`navigator.geolocation`) ister. Salonun koordinatlarına 30-50 metreden uzaktaysa turnike ASLA açılmaz.
2. **Turnike Üstüne Küçük Tablet/Ekran (Dinamik TOTP QR):** Kapıya kağıt yerine 7 inç ucuz bir tablet konur. Tabletteki QR her 15-30 saniyede bir değişir (tıpkı Google Authenticator gibi). Fotoğraf çekilse bile 15 saniye sonra geçersiz kalır.
3. **Turnikeye Sabit 2D Barkod Okuyucu Takmak:** Müşteri telefonundaki uygulamayı/ekranı turnikedeki fiziksel okuyucuya tutar.

---

## 2. Yönetici Tarafı: Web Sitesi (Web Dashboard) mi, Desktop Uygulaması mı?

### **Tavsiye: Kesinlikle Real-Time Web Dashboard (Web Sitesi)**
Neden masaüstü (desktop) programı yerine Web Dashboard?
1. **Her Cihazdan Erişim:** Resepsiyondaki Windows bilgisayar, müdürün masasındaki Mac, antrenörün elindeki iPad ve patronun evdeki cep telefonu aynı anda sisteme bağlanabilir.
2. **Sıfır Kurulum:** Bilgisayara format atılsa bile hiçbir şey kaybolmaz; Chrome'da `salon.fitpass.com/admin` linkine girilir, şifre yazılır ve sistem hazırdır.
3. **Gerçek Zamanlı Canlı İzleme (Real-time Stream):** WebSocket veya Server-Sent Events (SSE) teknolojisiyle, kapıda biri QR okuttuğu anda 50 milisaniyede ekrana düşer.
4. **Kiosk Tam Ekran Modu:** Resepsiyon ekranında Chrome `F11` (Tam Ekran) yapılır; masaüstü uygulaması gibi çerçevesiz, modern bir panel olarak çalışır.

---

## 3. QR Okutmayı bir Geçiş Sistemine (Turnike / Manyetik Kapı) Bağlamanın Mantığı Nedir?

Turnike veya manyetik kapı kilitleri sanıldığı kadar karmaşık bilgisayarlar değildir. Mantığı şöyledir:

### A. Turnikenin Elektriksel Çalışma Prensibi: "Kuru Kontak" (Dry Contact)
- Turnikelerin içindeki anakartta **`NO` (Normally Open)** ve **`COM` (Common)** adında iki klemens (kablo ucu) bulunur.
- Bu iki ucu birbirine 0.5 saniyeliğine (500ms) değdirip bıraktığınızda, turnike "tık" sesi çıkarır, solenoid kilidi boşa çıkar ve 1 kişilik dönüşe izin verir.

### B. Bizim Yazılımımız Bu Tetiği Nasıl Verir?
Turnikeyi tetiklemek için 3 yöntem vardır:

```text
[Yazılım Backend] ──(Wi-Fi / Ethernet HTTP İstek)──> [IP Röle (Shelly/ESP32)] ──(Kablo)──> [Turnike Anakartı NO/COM]
```

1. **Yöntem 1: IP / Wi-Fi Akıllı Röle Modülü (En Modern, Kablosuz ve Ucuz Çözüm — ÖNERİLEN):**
   - Turnikenin gövdesinin içine 10-15 dolarlık küçük bir Wi-Fi/Ethernet rölesi konur (Örn: **Shelly Plus 1**, **ESP32 Röle Kartı** veya **KMtronic Ethernet Relay**).
   - Bu röle spor salonunun Wi-Fi ağına bağlanır ve yerel bir IP adresi alır (Örn: `192.168.1.150`).
   - Müşteri QR okutup onaylandığında sunucumuz röleye gizli bir HTTP isteği atar:
     `POST http://192.168.1.150/relay/0?turn=on&timer=0.5`
   - Röle yarım saniye çeker, turnike açılır! Bilgisayardan turnikeye kablo çekmeye gerek kalmaz!
2. **Yöntem 2: Turnike Üstü Sabit QR Barkod Okuyucu (Endüstriyel Alternatif):**
   - Turnikenin üzerine 2D QR barkod okuyucu modül takılır (Wiegand 26/34 veya TCP/IP çıkışlı).
   - Üye kendi telefonundaki kişisel QR'ı okuyucuya tutar. Okuyucu turnike kontrol kartına sinyal yollar.
3. **Yöntem 3: Resepsiyon Bilgisayarına USB Röle Bağlamak:**
   - Bilgisayara USB ile bağlı 1 kanallı röle kartı takılır. Bilgisayardan turnikeye kablo çekilir. Bilgisayarda çalışan küçük bir arka plan servisi röleyi tıklar. (Kablo kirliliği yarattığı için IP röle çok daha avantajlıdır).

---

## 4. Kayıtsız Biri QR Okuttuğunda Anında Ekrana Yansıma Mantığı (Real-time Lead Alert)

Müşteri kapıya gelip duvardaki QR'ı okuttuğunda gerçekleşen 1 saniyelik senaryo:

```text
Adım 1: Ziyaretçi telefon kamerasıyla kapıdaki QR'ı okutur.
Adım 2: Telefon tarayıcısında anında 'FitPass Gate' sayfası açılır:
        "FitPass Club'a Hoş Geldiniz!"
Adım 3: Sistem çerez/cihaz parmak izinde kayıtlı üye bulamaz.
Adım 4: Backend anında Resepsiyon Paneline WebSocket ile sinyal basar:
        EVENT: 'VISITOR_SCANNED_AT_GATE' { gate: "Ana Giriş", time: "11:42:15" }
Adım 5: Resepsiyon ekranında ANINDA sesli "Ding! 🔔" uyarısı çalar ve ekranda pop-up belirir:
        "🚨 KAPIDA YENİ MİSAFİR! — Bir ziyaretçi kapıda QR okuttu."
Adım 6: Ziyaretçinin telefonunda ise şık bir form belirir:
        "Salonumuzu ziyaret etmek ve ücretsiz deneme antrenmanı için lütfen bilgilerinizi giriniz:
         [ Ad Soyad ] [ Telefon No ] [ Giriş Butonu ]"
Adım 7: Ziyaretçi bilgileri yazdığı anda resepsiyon ekranındaki kart güncellenir:
        "👤 Misafir: Mert Yılmaz (0532 123 45 67) — Kapı önünde bekliyor."
Adım 8: Resepsiyondaki görevli tek tıkla "Kapıyı Aç & Karşıla 🚪" butonuna basabilir!
```

Bu sayede spor salonu **hiçbir potansiyel müşteriyi kaçırmaz (Lead Capture)**. Resepsiyon yerinde olmasa bile telefonuna bildirim düşer.

---

## 5. Aidat & Ödeme Takibi ile Geçiş Yetkilendirme Motoru

Geçiş kararı motoru (`accessControlEngine`) arka planda şu kuralları işletir:

1. **Aktif Üye & Ödeme Tamam:**
   - Sonuç: `GRANTED`
   - Eylem: Turnike rölesi 500ms tetiklenir, kapı açılır.
   - Resepsiyon Paneli: Yeşil onay kutusu ("Deniz Kaya giriş yaptı - Kalan gün: 45").
2. **Aidatı Gecikmiş Üye (Borçlu):**
   - Sonuç: `DENIED_UNPAID`
   - Eylem: Turnike AÇILMAZ.
   - Müşteri Ekranı: "Aidat ödemeniz gecikmiştir. Lütfen resepsiyona başvurunuz."
   - Resepsiyon Paneli: Kırmızı uyarı ("🚨 Borçlu Üye Giriş Denemesi: Caner Demir - 1.500 TL Aidat Borcu Var").
   - Opsiyon: Resepsiyon dilerse tek tıkla "İstisna Tanı & Aç" yapabilir.
3. **Üyelik Süresi Dolmuş (Paketi Bitmiş):**
   - Sonuç: `DENIED_EXPIRED`
   - Eylem: Turnike açılmaz, üyelik yenileme linki gösterilir.
4. **Dondurulmuş Üyelik:**
   - Sonuç: `DENIED_FROZEN`
   - Eylem: Turnike açılmaz; "Üyeliğiniz 15 Ekim'e kadar dondurulmuştur" bilgisi verilir.

---

## 6. Sıradaki Adımlar ve Uygulama Yol Haritası (Roadmap)

Kullanıcının tercihine göre sistem aşağıdaki modüllerle inşa edilebilir:

1. **Modül 1 (Gate & Visitor Web Application):**
   - Kapıdaki QR'ın işaret ettiği mobil web karşılama sayfası (`/gate/1`).
   - Kayıtlı üyeler için tek dokunuşla giriş & geofencing konum doğrulaması.
   - Kayıtsız ziyaretçiler için hızlı lead kayıt formu.
2. **Modül 2 (Real-Time Admin & Reception Dashboard):**
   - WebSocket / SSE tabanlı canlı izleme masası (`/admin/dashboard`).
   - Canlı ziyaretçi kartları, anlık sesli ikazlar (`AudioContext`).
   - Üye arama, aidat/ödeme kaydı girme ve tek tıkla "Manuel Kapı Aç" butonu.
3. **Modül 3 (Hardware Relay Connector):**
   - Shelly / ESP32 IP röle ile konuşan hafif webhook/REST köprüsü.
   - Test ve simülasyon modu (donanım takılı değilken bile test edilebilir sanal röle).
4. **Modül 4 (Üye & Ödeme Yönetimi):**
   - Üyelik paketleri (Aylık, 3 Aylık, 6 Aylık, Yıllık, 10'luk Ders Kontörü).
   - Vade tarihi yaklaşan üyelere otomatik bildirim mekanizması.
