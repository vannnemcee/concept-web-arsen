# RINGKASAN PROYEK — ARSEN STORE (untuk lanjut di chat baru)

> Tempel isi file ini di awal chat baru, lalu tulis tugas berikutnya. Folder proyek:
> `d:\FILE Vann\---------- Tugas sekolah -------\project gua\web arsenstore\ke 2\`
> (dulunya `...\XI-RPL 1\bu nina\web arsenstore\ke 2\`; terminal agent kadang masih menunjuk path lama → gunakan path absolut baru / tool edit file, bukan shell).

## 1. Konsep
Toko digital **ARSEN STORE** (akun premium). Frontend **HTML + CSS + JS murni (ES Modules)**, tanpa framework & tanpa build. Backend rencana: **Firebase** (Firestore, Auth, Storage). Pembelian lewat **WhatsApp** (wa.me, pesan ter-encode, tab baru). Desain **monokrom hitam-putih minimalis**, font Inter, ikon SVG (bukan emoji), Dark/Light mode (localStorage `arsen-theme`), gambar produk **1:1** (`aspect-ratio:1/1; object-fit:cover; height:auto`).

## 2. Struktur file
```
index.html            Situs publik, "halaman" berpindah via JS (router hash): #home, #products, #about, #contact
products.html         Hanya redirect ke index.html#products (aman dihapus manual)
admin/login.html      Login (admin & reseller, satu halaman)
admin/dashboard.html  Dashboard admin: Dashboard, Produk, Harga Reseller, Akun Reseller, Pengaturan
reseller/dashboard.html  Dashboard reseller (daftar produk + perbandingan harga)
css/style.css · responsive.css · admin.css
js/
  firebase-config.js   Config Firebase (masih YOUR_...), DEFAULT_SETTINGS, DEMO_ADMIN {admin@arsen.local / arsen123}
  firebase-service.js  SEMUA akses data (Firestore/Auth/Storage) + MODE DEMO lokal (localStorage)
  main.js · router.js · bottom-nav.js · products.js · whatsapp.js · utils.js · icons.js · state.js
  theme.js · animations.js · background.js · site-config.js (PROFILE pembuat)
  admin.js · admin-reseller.js · admin-login.js · reseller.js
firestore.rules · storage.rules · firebase.json · README.md
```

## 3. Fitur yang SUDAH dibuat (kode ditulis; BELUM pernah diuji di browser)
- Landing: navbar + **tombol Masuk** → `admin/login.html`, hero (teks per huruf, typewriter, count-up stat), marquee, CTA katalog, Contact; **navigasi bawah (bottom-nav) di mobile** (≤860px); background partikel interaktif + cursor glow; reveal on scroll; tilt kartu; ripple tombol (semua mati bila `prefers-reduced-motion`).
- **Katalog** (halaman JS `#products`): search, chip kategori, sort (terbaru/termurah/termahal), kartu 1:1, label **Stok: N** (≤5 berkedip, 0 = Habis), modal detail, tombol Beli (tidak muncul jika habis).
- **Halaman About** (`#about`): kartu profil pembuat (nama **Evan Angga Subagja** — dari nama akun PC, mohon dicek), foto/inisial, sosial media dari `js/site-config.js` (URL masih KOSONG → tampil "Belum diisi"), + tentang toko.
- **Varian produk** (mis. Spotify 7 Hari / 1 Bulan): `product.variants=[{id,name,price}]`, `price` = termurah. Kartu: "Mulai dari". Modal: chip varian, harga berubah, pesan WA menyertakan `Varian: ...`.
- **Admin panel**: CRUD produk (stok, status otomatis dari stok, upload gambar atau URL, **editor varian** dengan harga publik + harga reseller), pengaturan toko (WA, nama, kontak), dashboard statistik, sidebar responsif.
- **Harga reseller** (menu admin): tabel edit-inline per produk/varian, selisih & %. Disimpan di koleksi TERPISAH `resellerPrices/{productId}` = `{base, variants:{id:harga}}` (tidak publik).
- **Akun reseller** (menu admin): buat akun dengan email + password custom (tombol password acak, kotak kredensial + salin), aktif/nonaktif, ubah password (mode demo) / kirim email reset (Firebase), hapus.
- **Dashboard reseller** (`reseller/dashboard.html`): statistik, pencarian, tabel Harga Publik (dicoret) vs Harga Reseller, hemat Rp & % + bar, tombol Order → WhatsApp admin. Admin yang membuka halaman ini dialihkan ke dashboard admin & sebaliknya.
- **Login satu pintu** `resolveRole(user)` → `admin` | `reseller` | null, lalu redirect sesuai peran.

## 4. MODE DEMO / lokal (selama firebaseConfig masih `YOUR_...`)
- Data di `localStorage`: `arsen-demo-products`, `arsen-demo-settings`, `arsen-demo-reseller-prices`, `arsen-demo-resellers`; sesi login di `sessionStorage` `arsen-demo-session` (JSON `{role,uid,email,name}`).
- Admin sementara: `admin@arsen.local` / `arsen123` (TIDAK AMAN, hanya uji coba; otomatis mati saat Firebase dikonfigurasi). Akun reseller demo dibuat admin; password tersimpan plaintext di localStorage.
- Seed produk (6 produk, Spotify & Netflix punya varian 7 Hari/1 Bulan + harga reseller contoh) hanya terisi bila localStorage masih kosong → bila browser sudah punya data lama, **hapus localStorage** (DevTools → Application → Clear site data) untuk melihat seed varian, atau edit produk manual.
- Upload gambar di mode demo: di-crop persegi 640px → data URL JPEG.

## 5. Keamanan / Firebase (belum dipasang — user minta "jangan Firebase dulu")
- `firestore.rules` sudah mencakup: products (publik baca; admin tulis; validasi termasuk `stock` & `variants`), settings, `resellerPrices` (admin + reseller aktif baca; admin tulis), `resellers` (admin kelola; reseller baca miliknya), `admins` (baca milik sendiri). `storage.rules`: upload hanya admin, <2MB, jpg/png/webp.
- Admin = dokumen `admins/{uid}` (dibuat manual di Console). Reseller dibuat admin dari UI (app Firebase sekunder `reseller-creator` agar admin tidak ter-logout) + dokumen `resellers/{uid}`. Hapus reseller = hapus dokumen (user Auth tetap ada tapi tanpa akses).
- Langkah konfigurasi lengkap ada di `README.md`.

## 6. Yang BELUM beres / perlu dilakukan berikutnya
1. **Uji di browser** (`npx serve .` atau Live Server): belum ada pengujian visual/fungsi sama sekali karena browser agent & shell gagal. Cek: konsol error, router, modal varian, form varian admin, harga reseller, buat akun reseller → login reseller → lihat perbandingan harga, bottom-nav mobile, tema gelap.
2. Isi **URL sosial media & foto** di `js/site-config.js`; konfirmasi nama pembuat.
3. Isi **nomor WhatsApp** di Admin → Pengaturan (tanpa itu tombol Beli menampilkan error toast).
4. Hapus manual `products.html` (sekarang hanya redirect).
5. Saat siap: konfigurasi Firebase (README), pasang rules, buat dokumen `admins/{uid}`, deploy.
6. Ide lanjutan (belum diminta): stok per varian, riwayat order reseller, tombol reset data demo, pagination.

## 7. Catatan teknis penting
- Terminal sering gagal ("no such directory") karena folder dipindah; edit file lewat tool edit/write dengan path absolut baru. `node --check` untuk semua `js/*.js` sudah LOLOS (dijalankan lewat tool run_workflow + Python subprocess, karena shell biasa gagal) — tapi itu hanya cek sintaks, bukan uji fungsi.
- Pesan WhatsApp produk: format wajib dari spesifikasi ("Halo Arsen Store! … Nama Produk … [Varian] … Harga … Apakah produk tersebut masih tersedia? Terima kasih.").
- Prinsip: jangan klaim fitur berfungsi bila belum diuji; jangan simpan secret di frontend; jangan buat login hardcoded kecuali akun sementara yang diminta user dan diberi label jelas.

## 8. LOG PER CHAT (tambahkan entri baru di bawah setiap chat)
- **Chat awal–akhir (sebelum log ini):** seluruh poin di bagian 1–7 (toko, katalog, stok, varian, admin, reseller, login sementara, About, router JS, bottom-nav mobile, animasi, background).
- **Chat: bottom-nav bisa digeser** — Indikator putih di navigasi bawah mobile kini `.nav-pill` yang bergeser halus saat tab diklik, dan bisa **digeser (drag) kiri-kanan**; saat dilepas baru pindah ke halaman tab terdekat (klik biasa tetap langsung pindah, pill ikut bergeser). File: `js/bottom-nav.js` (baru, dipanggil di `main.js`), CSS di `css/responsive.css` (`.nav-pill`, `.is-dragging`, `.is-preview`). Status: sintaks dicek; BELUM diuji di browser/HP. Catatan: file ini (POINT.md) = pengganti RINGKASAN-CHAT.md; setiap chat baru tambahkan entri log di sini.
