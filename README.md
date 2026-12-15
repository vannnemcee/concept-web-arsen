# ARSEN STORE

Toko digital minimalis hitam-putih: katalog produk (gambar 1:1), checkout via WhatsApp, Dark/Light mode, dan Admin Panel berbasis Firebase. Frontend murni HTML + CSS + JavaScript (ES Modules), tanpa framework dan tanpa build step.

## Struktur proyek

```
├── index.html            Satu-satunya file HTML situs publik. "Halaman" (Home / Products) berpindah lewat JavaScript (js/router.js, hash #home, #products, #about, #contact)
├── admin/
│   ├── login.html        Login admin (Firebase Auth)
│   └── dashboard.html    Dashboard, CRUD produk, pengaturan
├── css/  style.css · responsive.css · admin.css
├── js/
│   ├── firebase-config.js   <- ISI KONFIGURASI FIREBASE DI SINI
│   ├── firebase-service.js  Semua akses Firestore/Auth/Storage
│   ├── main.js · products.js · whatsapp.js · theme.js · icons.js · utils.js · state.js
│   └── admin.js · admin-login.js
├── assets/               favicon & ikon
├── firestore.rules       Security Rules Firestore
├── storage.rules         Security Rules Storage
└── firebase.json         Konfigurasi Firebase CLI (rules + hosting)
```

## Menjalankan secara lokal

ES Modules tidak jalan lewat `file://`, jadi gunakan server lokal:

```bash
npx serve .          # atau: python -m http.server 8080
```
Atau pakai ekstensi **Live Server** di VS Code, lalu buka `index.html`.

**Mode demo / akun sementara:** selama `firebase-config.js` masih berisi `YOUR_...`, situs berjalan **lokal**: produk & pengaturan disimpan di `localStorage` browser, dan admin panel bisa dibuka lewat tombol **Masuk** dengan akun sementara `admin@arsen.local` / `arsen123` (dapat diubah di `DEMO_ADMIN`, `js/firebase-config.js`). Akun ini **tidak aman** (terlihat di source code) dan otomatis nonaktif begitu Firebase dikonfigurasi. Profil pembuat (halaman About) diatur di `js/site-config.js`.

## Konfigurasi Firebase

1. Buka <https://console.firebase.google.com> → **Add project**.
2. **Build → Firestore Database → Create database** (production mode).
3. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**.
4. **Build → Storage → Get started** (opsional). *Catatan:* Firebase kini dapat mewajibkan paket Blaze untuk Storage. Jika tidak ingin, lewati; admin tetap bisa mengisi **URL gambar** pada form produk.
5. **Project settings → General → Your apps → Web (`</>`)** → daftarkan app, salin objek `firebaseConfig` ke [js/firebase-config.js](js/firebase-config.js).
6. **Authentication → Users → Add user**: buat email + password admin. Salin **User UID**-nya.
7. **Firestore → Start collection** `admins` → Document ID = **UID tadi** → tambahkan field bebas (mis. `role: "admin"`). Inilah yang menjadikan akun tersebut admin. Tambah UID lain untuk admin tambahan.
8. Pasang Security Rules (di bawah).
9. Buka `admin/login.html`, login, lalu isi **Pengaturan** (nomor WhatsApp, nama toko, kontak) dan tambah produk.

> Config Firebase web (apiKey dll.) memang publik. Yang melindungi data adalah Security Rules + Authentication. Jangan pernah menaruh service account / private key di frontend.

## Memasang Security Rules

**Lewat Console:** Firestore → tab **Rules** → tempel isi [firestore.rules](firestore.rules) → **Publish**. Storage → tab **Rules** → tempel [storage.rules](storage.rules) → **Publish**.

**Lewat CLI:**
```bash
npm i -g firebase-tools
firebase login
firebase use --add            # pilih project
firebase deploy --only firestore:rules,storage
```

Ringkasan aturan: pengunjung hanya `read` pada `products` & `settings`; hanya UID yang ada di `/admins/{uid}` yang boleh create/update/delete (dengan validasi tipe & panjang field); `/admins` tidak bisa ditulis dari client; upload gambar dibatasi < 2 MB & JPG/PNG/WebP.

## Struktur database

`products/{id}`: `name, category, price (number), stock (integer, 0 = habis), description, imageUrl, imagePath, status ("available" | "soldout"), createdAt, updatedAt`
`settings/site`: `storeName, storeDescription, whatsappNumber, contactInformation {email, hours, address}`
`admins/{uid}`: penanda hak admin (dibuat manual).
`products` juga punya `variants` [{id,name,price}] (opsional; `price` = varian termurah).
`resellerPrices/{productId}`: `{base, variants:{idVarian: harga}}` — **tidak publik** (hanya admin & reseller aktif).
`resellers/{uid}`: `{name, email, active, createdAt}` — dibuat admin lewat menu Akun Reseller (password hanya di Firebase Auth).

Perubahan admin langsung muncul di halaman pelanggan lewat listener realtime `onSnapshot` (tanpa refresh).

## Deployment

**Firebase Hosting** (paling mudah, sudah ada `firebase.json`):
```bash
firebase deploy --only hosting
```
**Netlify / Vercel / GitHub Pages / Cloudflare Pages:** upload folder ini apa adanya (static site, tanpa build).
Setelah deploy, tambahkan domain situs ke **Authentication → Settings → Authorized domains**.

## Checkout WhatsApp

Tombol "Beli Sekarang" membuka `https://wa.me/<nomor>?text=<pesan ter-encode>` di tab baru dengan format pesan yang ditentukan. Nomor diatur di Admin → Pengaturan (otomatis dinormalisasi, `08…` → `628…`). Jika belum diatur, muncul notifikasi error, bukan link rusak.

## Catatan keamanan

- Autentikasi sepenuhnya Firebase Auth; tidak ada password di kode/localStorage.
- Dashboard memeriksa sesi **dan** dokumen `admins/{uid}`; namun yang benar-benar mengamankan data adalah Rules di server.
- Konten produk dirender dengan escape HTML (anti XSS).
