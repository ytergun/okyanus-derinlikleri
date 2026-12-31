# ABİSAL KEŞİF — 3B Okyanus Derinlikleri Araştırma Platformu

**BİLP2135 Web II Final Projesi** kapsamında geliştirilen, kullanıcıların okyanus yüzeyinden (`0 m`) Mariana Çukuru'nun en derin noktasına (`10.935 m — Challenger Deep`) kadar 5 okyanus kuşağını, 18 etkileşimli 3B deniz canlısını ve 3 tarihi batığı/aracı etkileşimli olarak keşfedip kendi **Dalış Keşif Raporunu** oluşturabildiği 3B web uygulamasıdır.

- **Canlı Uygulama Bağlantısı:** https://ytergun.github.io/okyanus-derinlikleri/
- **3B Canlı Galerisi (18 Tür):** https://ytergun.github.io/okyanus-derinlikleri/?galeri
- **Kaynak Kod Deposu:** https://github.com/ytergun/okyanus-derinlikleri
- **Deneme Hesabı:** Gerekmemektedir — uygulama kurulum veya giriş gerektirmeden tarayıcıda tek tıklamayla çalışır.

---

## Hedef Kullanıcı, Problem ve Özgün Fayda

- **Hedef Kullanıcı:** Deniz biyolojisi, oşinografi ve su altı tarihine meraklı öğrenciler ve genel kullanıcılar.
- **Problem:** Okyanus kuşakları (ışık, sıcaklık, hidrostatik basınç değişimleri) ve derin deniz canlıları çoğunlukla statik infografiklerle anlatılır; derinlik arttıkça ortamın ve yaşamın nasıl değiştiği somut olarak deneyimlenemez.
- **Çözüm:** Kaydırma ve doğrudan derinlik seçimiyle gerçek zamanlı 3B dalış simülasyonu; dalga fiziğiyle hareket eden Viking Line M/S Europa, derinliğe bağlı ışık emilimi, imleç kontrollü dalış feneri, 360° incelenebilen 3B canlı ve batık modelleri (RMS Titanic dâhil) ile canlı ilerleme tutan **Dalış Keşif Raporu** akışı.

---

## Ana İşlevi Deneme Adımları (2 Senaryo + Hata Yönetimi)

1. **Başlangıç** — `DALIŞA BAŞLA` ile Güneş Işığı Kuşağı’na, yaklaşık 70 metreye inin. Raporunuzu tamamlamak için beş kuşağı ziyaret edin ve en az üç farklı canlı, batık veya araç inceleyin.
2. **140 m** — `MENÜ → ÖZEL DERİNLİĞE DAL` alanına `140` yazıp `DERİNLİĞE GİT` düğmesine basın. Göstergelerde 15 ATM ve yaklaşık %4 ışık görünür. `CANLILAR` bölümünden Büyük Beyaz Köpekbalığı’nı açın. 3B modeli döndürün ve belgesel fotoğrafıyla karşılaştırın.
3. **3.800 m** — Aynı alana `3800` veya Türkçe binlik ayıracıyla `3.800` yazın. Basınç 381 ATM’ye çıkar, ışık %0’a düşer. RMS Titanic kartından batığı inceleyin.
4. **Hata durumları** — `15000` girildiğinde sınır uyarısındaki `10.935 m’ye Dal` düğmesiyle devam edin. `abc` girerseniz alan sayısal bir değer ister. Katalogda `aslan` aratıp `ARAMAYI VE FİLTREYİ TEMİZLE` ile tüm kayıtlara geri dönün.
5. **Sonuç** — `RAPOR` listesinden eksik kuşaklara gidin ve üç farklı keşfi tamamlayın. `GÖREV TAMAMLANDI` mesajı, en derin dalışınız ve keşifleriniz raporda görünür. Tarayıcı yerel depolamaya izin verdiğinde kayıt sayfa yenilendikten sonra da korunur.

---

## Mimari ve Dosya Sorumlulukları

- `src/data/oceanData.ts`: 5 okyanus kuşağı, 18 canlı ve 3 tarihi batık/araç verisi, derinlik–basınç–sıcaklık–ışık hesapları.
- `src/engine/OceanEngine.ts`: Three.js sahne yönetimi, aşamalı (lazy) model yükleme, kamera fiziği, imleç dalış feneri ve raycasting etkileşimleri.
- `src/engine/waves.ts` & `src/engine/shaders.ts`: Animasyonlu yükseklik verisi ve sekiz Gerstner dalgasıyla su yüzeyi, etkileşimli halkalar ve su altı optiği.
- `src/engine/europa.ts`, `vessel.ts` ve `floaters.ts` gemi modelini yükler, su yüksekliğini örnekler ve gövdeyle şamandıranın hareketini hesaplar.
- `src/engine/procedural/`: 18 deniz canlısının prosedürel 3B gövde, yüzgeç, doku ve vertex-shader yüzme animasyonu modülleri.
- `src/engine/landmarks.ts`: 3B RMS Titanic pruva enkazı, USS Samuel B. Roberts ve DSV derin keşif denizaltısı modelleri.
- `src/components/`: Duyarlı (mobil & masaüstü) arayüz bileşenleri (`Navbar`, `DepthRulers`, `TelemetryHUD`, `StorySections`, `CreatureModal`, `CatalogModal`, `ExpeditionReportModal`).

---

## Yüzey etkileşimi ve model kaynakları

Suya tıklayın veya dokunun. Sürükleyerek dalga izi bırakın. Gemiye dokunduğunuzda gövde sallanır ve pruvada su sıçrar.

- [Viking Line M/S Europa (1993)](https://sketchfab.com/3d-models/viking-line-ms-europa-1993-c27533d9b3024e6c835d5f308a8f278e) — [FHA_studios](https://sketchfab.com/FHA_ships), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Özgün GLB dosyası sahnede ölçeklendirildi, konumlandırıldı ve dalga hareketine bağlandı.
- [ocean wave](https://sketchfab.com/3d-models/ocean-wave-f86f444dc7cc4458a0140f05a03c5896) — [Andrea Marziano](https://sketchfab.com/3dartel), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modelin 20 şekil hedefi ve animasyon eğrisi, 192 × 192 çözünürlükte 40 karelik döngüsel yükseklik verisine dönüştürüldü. Etkileşim, su malzemesi, yansımalar ve köpük uygulama içinde hesaplanır.

## Kurulum ve Çevrim İçi Yayımlama

```bash
npm ci
npm run dev      # Yerel geliştirme (http://127.0.0.1:5173)
npm run build    # Üretim derlemesi (dist/)
npm test         # Birim testleri
npm run test:e2e  # Tarayıcı testleri (Windows: Edge, diğer: Playwright Chromium)
```

- **GitHub Pages:** Repoyu GitHub'a yükleyip *Settings → Pages → Source: GitHub Actions* seçildiğinde `.github/workflows/deploy-pages.yml` otomatik olarak yayımlar (`vite.config.ts` içinde `base: './'` yapılandırılmıştır).
- **Netlify:** `netlify.toml` hazır durumdadır; proje klasörünü veya `dist/` çıktısını doğrudan Netlify'a bağlayarak yayımlayabilirsiniz.

---

## Yapay Zekâ Kullanım Beyanı

Bu projede Three.js prosedürel 3B canlı geometrilerinin, GLSL dalga/su altı gölgelendiricilerinin, yüzerlik fiziğinin ve React arayüz bileşenlerinin geliştirilmesinde yapay zekâ kodlama asistanından yararlanılmıştır. Üretilen tüm kodlar TypeScript derleyicisi (`tsc`), Vite üretim derlemesi (`npm run build`) ve tarayıcı üzerinde masaüstü/mobil görünüm ile etkileşim testlerinden geçirilerek kontrol edilmiştir.

### Serbest dalış sahnesindeki canlı modelleri

Aşağıdaki Sketchfab modelleri aksi belirtilmedikçe [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) lisansıyla kullanılır. Modeller web için optimize edildi, sahneye göre ölçeklendi ve yönlendirildi. Deniz kaplumbağası ile dev kalamarın geometrisi sadeleştirildi. Fener balığının malzemesi glTF metalik/pürüzlülük biçimine dönüştürüldü. İspermeçet balinasının kaynak dosyasındaki su yüzeyi sahneye alınmadı.

- [sea turtle](https://sketchfab.com/3d-models/sea-turtle-442800e6cfe0447ba51327f863c45d7e) — C.J..Goldman
- [great white shark](https://sketchfab.com/3d-models/great-white-shark-bf81b64f0121443da38112f706b7356f) — Sealife Fan 3
- [sperm whale animated marine mammals series](https://sketchfab.com/3d-models/sperm-whale-animated-marine-mammals-series-37dd875ead1b44318b682a978ed53983) — nolanfa
- [giant squid](https://sketchfab.com/3d-models/giant-squid-4823127eab7c4d8a81a9f72a96fd89db) — Bluh
- [angler fish](https://sketchfab.com/3d-models/angler-fish-ffd60be88abc41309ed5071ecfadd4c2) — all of life
- [vampire squid](https://sketchfab.com/3d-models/vampire-squid-4a19c53d3f8b43af884299caab48fe9d) — Razan Negm, Vanessa Celine ve Maria Drăgan
- [opisthoteuthidae dumbo octopus](https://sketchfab.com/3d-models/opisthoteuthidae-dumbo-octopus-b798bba56507441fb9abf959128f5f26) — APO

- [bottlenose dolphin](https://sketchfab.com/3d-models/bottlenose-dolphin-4bb04fa58d6846938e07bb38507e3f3a) — popcornbag, CC BY 4.0
- [bluefin tuna](https://sketchfab.com/3d-models/bluefin-tuna-2509e7a719974132b7be09fe287eadc9) — tuna_3608, CC BY 4.0
- [manta](https://sketchfab.com/3d-models/manta-cdc4752c492c43559caa4cfb528000d8) — misaooo, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)
- [simple moon jellyfish baked animation](https://sketchfab.com/3d-models/simple-moon-jellyfish-baked-animation-3d911c511f2744ec9bfb99d46d2d6e14) — n-, CC BY 4.0
- [lanternfishcache 01](https://sketchfab.com/3d-models/lanternfishcache-01-2f4cebdd22a049cdb41e76028b2e6d5c) — jasonstrougo, CC BY 4.0
- [gulper eel eurypharynx pelecanoides](https://sketchfab.com/3d-models/gulper-eel-eurypharynx-pelecanoides-fbae0106acab48f4869141df9d8c37da) — SpaceGolby, CC BY 4.0
- [mariana snailfish](https://sketchfab.com/3d-models/mariana-snailfish-8a16edacaa274169af8a951cfbbf813f) — fishguy, CC BY 4.0
- [riftia pachyptila](https://sketchfab.com/3d-models/riftia-pachyptila-7ed57202b36843c08b2340bd8ac50442) — Scientart, CC BY 4.0

Yeni modeller web için ölçeklendirildi. Mobil aktarım boyutunu azaltmak için dokular küçültüldü ve gerekli modellerin geometrisi sadeleştirildi. Yunus, orkinos ve fenerli balık modelleri sahnede sürü halinde gösterilir. Fenerli balık modeli bir cins veya tür teşhisi iddiası taşımayan temsili bir modeldir.

Final tesliminde bir arkadaşınızdan iki derinlik senaryosundan birini ve görev raporunu denemesini isteyin. Gözlemlediğiniz bir güçlüğü ve buna göre yaptığınız değişikliği sunumda gösterin.

### Sloane engerek balığı

[World Fish GLB](https://huggingface.co/datasets/codepawl/world-fish-glb/tree/main/objects/chauliodus_sloani) veri kümesindeki *Chauliodus sloani* modeli CodePawl tarafından @nachat_dayo'nun fish-kit yöntemiyle hazırlanmıştır ve [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) kapsamında kullanılır. Web sürümü 142.744 bayttır. Model dalış sahnesi ve katalog önizlemesi için ölçeklendirildi.

### RMS Titanic batığı

[Titanic Wreck (Remake)](https://sketchfab.com/3d-models/titanic-wreck-remake-b5417115d9824cfb8281f565bd3bd5e2), Alambrito Delgado B] ve kaynak model katkısı için Vehicle Boy. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Model web için sıkıştırıldı ve dalış sahnesine göre ölçeklendirildi.
