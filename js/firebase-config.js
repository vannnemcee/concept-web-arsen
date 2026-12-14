/**
 * ARSEN STORE — Konfigurasi Firebase
 *
 * Isi objek `firebaseConfig` di bawah dengan konfigurasi Web App dari
 * Firebase Console (Project settings 9IM> General > Your apps > SDK setup).
 * Nilai ini BUKAN rahasia (aman ada di frontend); keamanan data dijaga oleh
 * Firestore/Storage Security Rules (lihat firestore.rules & storage.rules).
 *
 * Selama masih berisi "YOUR_...", website berjalan dalam MODE DEMO
 * (data contoh lokal, read-only, diberi label jelas di halaman).
 */
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
};

export const isFirebaseConfigured = !Object.values(firebaseConfig).some((v) =>
  String(v).startsWith("YOUR_")
);

/**
 * Akun admin SEMENTARA, hanya aktif saat Firebase BELUM dikonfigurasi (mode lokal).
 * Tidak aman (terlihat di source code) -> hanya untuk pengembangan/tugas.
 * Otomatis dinonaktifkan begitu firebaseConfig diisi; admin lalu memakai Firebase Auth.
 */
export const DEMO_ADMIN = { email: "admin@arsen.local", password: "arsen123" };

/** Nilai awal pengaturan toko bila dokumen settings/site belum dibuat. */
export const DEFAULT_SETTINGS = {
  storeName: "Arsen Store",
  storeDescription:
    "Toko digital modern untuk produk akun premium. Lihat katalog, cek harga, lalu pesan langsung lewat WhatsApp.",
  whatsappNumber: "",
  contactInformation: {
    email: "",
    address: "",
    hours: "",
  },
};
