# 🇹🇷 TürkçeAI — Deploy Rehberi

Bu klasör, TürkçeAI platformunu gerçek bir web sitesine dönüştürmek için her şeyi içerir.
API anahtarın **tarayıcıda görünmez** — güvenli backend fonksiyonunda saklanır.

---

## 📋 İHTİYACIN OLANLAR (hepsi ücretsiz)
1. **GitHub hesabı** → github.com
2. **Netlify hesabı** → netlify.com (GitHub ile giriş yapabilirsin)
3. **Anthropic API anahtarı** → console.anthropic.com (5$ zaten yüklü)

---

## 🔑 ADIM 1 — API Anahtarını Al
1. console.anthropic.com adresine gir
2. Sol menüden **"API Keys"** → **"Create Key"**
3. İsim ver (örn: "turkceai"), oluştur
4. Çıkan anahtarı **kopyala** ve bir yere kaydet (örn: sk-ant-api03-xxxxx...)
   ⚠️ Bu anahtarı KİMSEYLE paylaşma, sosyal medyaya koyma!

---

## 📦 ADIM 2 — Kodu GitHub'a Yükle

### Kolay yol (sürükle-bırak, GitHub gerekmez):
Aslında Netlify'a direkt bu klasörü sürükleyebilirsin (Adım 3'e bak).

### GitHub yolu (güncellemeler için daha iyi):
1. github.com'da **"New repository"** → isim: `turkceai` → **Create**
2. Bu klasördeki TÜM dosyaları yükle (GitHub'ın "uploading an existing file" linki ile sürükle-bırak)
   - index.html, package.json, vite.config.js, netlify.toml
   - src/ klasörü (App.jsx, main.jsx)
   - netlify/ klasörü (functions/claude.js)

---

## 🚀 ADIM 3 — Netlify'a Deploy Et

### A) GitHub bağlayarak:
1. netlify.com → **"Add new site"** → **"Import an existing project"**
2. GitHub'ı seç → `turkceai` deposunu seç
3. Ayarlar otomatik gelir (netlify.toml sayesinde):
   - Build command: `npm run build`
   - Publish directory: `dist`
4. **"Deploy"** demeden ÖNCE → Adım 4'ü yap (anahtar)!

### B) Sürükle-bırak (GitHub'sız):
1. Önce bilgisayarında bu klasörde `npm install` sonra `npm run build` çalıştır
2. Oluşan `dist` klasörünü netlify.com'daki kutuya sürükle
   ⚠️ Bu yöntemde backend fonksiyonu çalışmaz, GitHub yöntemi önerilir.

---

## 🔐 ADIM 4 — API Anahtarını Netlify'a Ekle (EN ÖNEMLİ ADIM)
1. Netlify site panelinde: **"Site configuration"** → **"Environment variables"**
2. **"Add a variable"**:
   - Key (isim): `ANTHROPIC_API_KEY`
   - Value (değer): kopyaladığın anahtar (sk-ant-...)
3. Kaydet
4. **"Deploys"** sekmesine git → **"Trigger deploy"** → **"Deploy site"**

---

## ✅ ADIM 5 — Test Et
1. Netlify sana bir adres verir: `https://rastgele-isim.netlify.app`
2. Aç, "AI Pratik"e gir, "Merhaba" yaz
3. AI cevap veriyorsa → 🎉 BAŞARDIN!

---

## 🌐 ADIM 6 (opsiyonel) — Kendi Domainin
1. porkbun.com veya namecheap.com'dan `turkceai.com` gibi bir adres al (~10$/yıl)
2. Netlify → **"Domain management"** → **"Add a domain"** → adresini gir
3. Netlify'ın verdiği DNS ayarlarını domain sağlayıcına gir

---

## 💳 ADIM 7 (opsiyonel) — Stripe (gerçek ödeme)
Kodda `buy.stripe.com/YOUR_STRIPE_LINK` yazan yerler var.
1. stripe.com → ürün oluştur (Pro üyelik $4/ay)
2. Ödeme linkini al
3. App.jsx'te tüm `YOUR_STRIPE_LINK` yerlerini gerçek linkinle değiştir

---

## ❓ SORUN GİDERME
- **"API anahtarı ayarlanmamış"** → Adım 4'ü atladın, env variable ekle + yeniden deploy
- **Build hatası** → package.json eksik olabilir, tüm dosyaları yüklediğinden emin ol
- **Sayfa boş** → tarayıcı konsolunu (F12) kontrol et

---

## 📁 DOSYA YAPISI
```
turkceai/
├── index.html              ← ana HTML
├── package.json            ← bağımlılıklar
├── vite.config.js          ← derleme ayarı
├── netlify.toml            ← Netlify ayarı
├── src/
│   ├── App.jsx             ← TÜM platform kodu
│   └── main.jsx            ← başlangıç + depolama
└── netlify/functions/
    └── claude.js           ← güvenli API backend (anahtar burada)
```

Kolay gelsin! 🇹🇷
