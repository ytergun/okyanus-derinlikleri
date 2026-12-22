# ABİSAL KEŞİF — 3B Okyanus Derinlikleri Araştırma Platformu

**BİLP2135 Web II Final Projesi** kapsamında geliştirilen, kullanıcıların okyanus yüzeyinden (`0 m`) Mariana Çukuru'nun en derin noktasına (`10.935 m — Challenger Deep`) kadar 5 okyanus kuşağını, 18 prosedürel 3B deniz canlısını ve 3 tarihi batığı/aracı etkileşimli olarak keşfedip kendi **Dalış Keşif Raporunu** oluşturabildiği 3B web uygulamasıdır.

- **Canlı Uygulama Bağlantısı:** https://ytergun.github.io/okyanus-derinlikleri/
- **3B Canlı Galerisi (18 Tür):** https://ytergun.github.io/okyanus-derinlikleri/?galeri
- **Kaynak Kod Deposu:** https://github.com/ytergun/okyanus-derinlikleri
- **Deneme Hesabı:** Gerekmemektedir — uygulama kurulum veya giriş gerektirmeden tarayıcıda tek tıklamayla çalışır.

---

## Hedef Kullanıcı, Problem ve Özgün Fayda

- **Hedef Kullanıcı:** Deniz biyolojisi, oşinografi ve su altı tarihine meraklı öğrenciler ve genel kullanıcılar.
- **Problem:** Okyanus kuşakları (ışık, sıcaklık, hidrostatik basınç değişimleri) ve derin deniz canlıları çoğunlukla statik infografiklerle anlatılır; derinlik arttıkça ortamın ve yaşamın nasıl değiştiği somut olarak deneyimlenemez.
- **Çözüm:** Kaydırma ve doğrudan derinlik seçimiyle gerçek zamanlı 3B dalış simülasyonu; dalga fiziğiyle hareket eden balıkçı teknesi, derinliğe bağlı ışık emilimi, imleç kontrollü dalış feneri, 360° incelenebilen 3B canlı ve batık modelleri (RMS Titanic dâhil) ile canlı ilerleme tutan **Dalış Keşif Raporu** akışı.

---

## Ana İşlevi Deneme Adımları (2 Senaryo + Hata Yönetimi)

1. **Yüzey Etkileşimi (`0 m`):** Açık suya tıklayarak dalgacık/su sıçraması oluşturun; 3B balıkçı teknesine veya şamandıralara tıklayarak dalga üzerinde sallanmasını izleyin.
2. **Senaryo 1 — Sığ Su ve Güneş Işığı Kuşağı (`140 m`):** `DALIŞA BAŞLA` butonuna basın veya `MENÜ → ÖZEL DERİNLİĞE DAL` alanına `140` yazıp `DERİNLİĞE GİT` deyin. Basıncın `15 ATM`, ışığın `%4–5` seviyesine düştüğünü, 3B Büyük Beyaz Köpekbalığı'nı ve güneş hüzmelerini gözlemleyin; canlıya tıklayıp `3B MODEL` ve `BELGESEL FOTOĞRAFI` sekmelerini inceleyin.
3. **Senaryo 2 — Gece Yarısı Kuşağı ve RMS Titanic Batığı (`3.800 m`):** Sol cetveldeki `⚓ -3800` düğmesine veya `MENÜ → ÖZEL DERİNLİĞE DAL` alanına `3800` yazıp dalın. Mutlak karanlıkta (`%0 Işık`, `381 ATM`) fareyi gezdirerek dalış fenerini kullanın, 3B RMS Titanic pruva enkazını ve ROV projektörlerini inceleyip kartını açın.
4. **Hata Yönetimi Testi:**
   - `MENÜ → ÖZEL DERİNLİĞE DAL` alanına `15000` (Challenger Deep'ten derin) veya metin (`abc`) girin → anlaşılır hata mesajı ve tek tıkla **`10.935 m'ye Dal`** kurtarma düğmesi görünür.
   - `CANLILAR` kataloğundaki arama kutusuna olmayan bir kelime (örn. `aslan`) yazın → boş sonuç geri bildirimi ve **`ARAMAYI VE FİLTREYİ TEMİZLE`** kurtarma düğmesi çıkar.
5. **Görevi Tamamlama:** Alt çubuktaki **`RAPOR`** düğmesine tıklayarak ulaştığınız maksimum derinliği, ziyaret edilen kuşakları ve keşfettiğiniz tür/batık özetini görüntüleyin.

---

## Mimari ve Dosya Sorumlulukları

- `src/data/oceanData.ts`: 5 okyanus kuşağı, 18 canlı ve 3 tarihi batık/araç verisi, derinlik–basınç–sıcaklık–ışık hesapları.
- `src/engine/OceanEngine.ts`: Three.js sahne yönetimi, aşamalı (lazy) model yükleme, kamera fiziği, imleç dalış feneri ve raycasting etkileşimleri.
- `src/engine/waves.ts` & `src/engine/shaders.ts`: CPU/GPU paylaşımlı 6 katmanlı Gerstner dalga fiziği, etkileşimli dalgacık shader'ı ve su altı optiği.
- `src/engine/vessel.ts` & `src/engine/floaters.ts`: 3B balıkçı teknesi (`KARADENİZ-34`) ve yüzen şamandıra/kasaların 4 noktalı yüzerlik fiziği.
- `src/engine/procedural/`: 18 deniz canlısının prosedürel 3B gövde, yüzgeç, doku ve vertex-shader yüzme animasyonu modülleri.
- `src/engine/landmarks.ts`: 3B RMS Titanic pruva enkazı, USS Samuel B. Roberts ve DSV derin keşif denizaltısı modelleri.
- `src/components/`: Duyarlı (mobil & masaüstü) arayüz bileşenleri (`Navbar`, `DepthRulers`, `TelemetryHUD`, `StorySections`, `CreatureModal`, `CatalogModal`, `ExpeditionReportModal`).

---

## Kurulum ve Çevrim İçi Yayımlama

```bash
npm install
npm run dev      # Yerel geliştirme (http://127.0.0.1:5173)
npm run build    # Üretim derlemesi (dist/)
```

- **GitHub Pages:** Repoyu GitHub'a yükleyip *Settings → Pages → Source: GitHub Actions* seçildiğinde `.github/workflows/deploy-pages.yml` otomatik olarak yayımlar (`vite.config.ts` içinde `base: './'` yapılandırılmıştır).
- **Netlify:** `netlify.toml` hazır durumdadır; proje klasörünü veya `dist/` çıktısını doğrudan Netlify'a bağlayarak yayımlayabilirsiniz.

---

## Yapay Zekâ Kullanım Beyanı

Bu projede Three.js prosedürel 3B canlı geometrilerinin, GLSL dalga/su altı gölgelendiricilerinin, yüzerlik fiziğinin ve React arayüz bileşenlerinin geliştirilmesinde yapay zekâ kodlama asistanından yararlanılmıştır. Üretilen tüm kodlar TypeScript derleyicisi (`tsc`), Vite üretim derlemesi (`npm run build`) ve tarayıcı üzerinde masaüstü/mobil görünüm ile etkileşim testlerinden geçirilerek kontrol edilmiştir.
