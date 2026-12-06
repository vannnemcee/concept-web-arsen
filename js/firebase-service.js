/**
 * Lapisan layanan Firebase (Firestore, Auth, Storage).
 * Seluruh halaman hanya berbicara ke modul ini, tidak langsung ke SDK.
 *
 * - Mode "firebase": config sudah diisi -> data nyata + realtime listener.
 * - Mode "demo": config belum diisi -> data contoh lokal, READ-ONLY.
 *   (Login admin sengaja tidak tersedia di mode demo; tidak ada login palsu.)
 */
import { firebaseConfig, isFirebaseConfigured, DEFAULT_SETTINGS } from "./firebase-config.js";

const SDK_VERSION = "10.12.2";
const CDN = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;

export const mode = isFirebaseConfigured ? "firebase" : "demo";
export const IMAGE_RULES = { types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 2 * 1024 * 1024 };

let fb = null;
let sdkError = null;

if (isFirebaseConfigured) {
  try {
    const [appM, authM, fsM, stM] = await Promise.all([
      import(CDN + "firebase-app.js"),
      import(CDN + "firebase-auth.js"),
      import(CDN + "firebase-firestore.js"),
      import(CDN + "firebase-storage.js"),
    ]);
    const app = appM.initializeApp(firebaseConfig);
    fb = { auth: authM.getAuth(app), db: fsM.getFirestore(app), storage: stM.getStorage(app), authM, fsM, stM };
  } catch (err) {
    sdkError = err;
    console.error("Gagal memuat Firebase SDK", err);
  }
}

/* ------------------------------------------------------------------ */
/* Util                                                                */
/* ------------------------------------------------------------------ */
export function friendlyError(err) {
  const code = err?.code || "";
  const map = {
    "permission-denied": "Akses ditolak. Pastikan akun Anda terdaftar sebagai admin dan Security Rules sudah dipasang.",
    "unavailable": "Layanan tidak dapat dijangkau. Periksa koneksi internet Anda.",
    "auth/invalid-credential": "Email atau password salah.",
    "auth/wrong-password": "Email atau password salah.",
    "auth/user-not-found": "Email atau password salah.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi beberapa saat.",
    "auth/network-request-failed": "Koneksi jaringan bermasalah.",
    "auth/user-disabled": "Akun ini dinonaktifkan.",
    "storage/unauthorized": "Upload ditolak. Periksa Storage Rules dan pastikan Anda admin.",
    "storage/retry-limit-exceeded": "Upload gagal karena koneksi. Coba lagi atau gunakan URL gambar.",
    "storage/bucket-not-found": "Firebase Storage belum diaktifkan. Gunakan kolom URL gambar sebagai alternatif.",
  };
  return map[code] || err?.message || "Terjadi kesalahan tak terduga.";
}

const requireFb = () => {
  if (!fb) throw new Error(sdkError ? "Firebase SDK gagal dimuat. Periksa koneksi internet." : "Firebase belum dikonfigurasi (mode demo, read-only).");
  return fb;
};

/* ------------------------------------------------------------------ */
/* Data demo (hanya dipakai saat Firebase belum dikonfigurasi)         */
/* ------------------------------------------------------------------ */
const DEMO_PRODUCTS = [
  ["Spotify Premium", "Music", 25000, "available", "Contoh produk (mode demo). Akses musik tanpa iklan dan unduh offline."],
  ["Netflix Premium", "Streaming", 45000, "available", "Contoh produk (mode demo). Nonton film dan serial kualitas tinggi."],
  ["YouTube Premium", "Streaming", 20000, "available", "Contoh produk (mode demo). Video tanpa iklan dan pemutaran di latar belakang."],
  ["Canva Pro", "Design", 15000, "available", "Contoh produk (mode demo). Template premium dan fitur desain lengkap."],
  ["Apple Music", "Music", 30000, "soldout", "Contoh produk (mode demo). Status habis untuk menguji tampilan stok kosong."],
  ["Disney+ Hotstar", "Streaming", 35000, "available", "Contoh produk (mode demo). Tontonan keluarga dan film populer."],
].map(([name, category, price, status, description], i) => ({
  id: `demo-${i + 1}`, name, category, price, status, description, stock: [20, 12, 8, 15, 0, 3][i], imageUrl: "", imagePath: "", createdAt: Date.now() - i * 1000, updatedAt: Date.now(),
}));

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */
const toMillis = (v) => (v?.toMillis ? v.toMillis() : typeof v === "number" ? v : 0);

function normalizeProduct(id, data) {
  // stock: null = produk lama tanpa data stok (stok tidak ditampilkan)
  const stock = data.stock === undefined || data.stock === null || !Number.isFinite(Number(data.stock)) ? null : Math.max(0, Math.floor(Number(data.stock)));
  return {
    id,
    name: data.name || "",
    category: data.category || "Lainnya",
    price: Number(data.price) || 0,
    description: data.description || "",
    imageUrl: data.imageUrl || "",
    imagePath: data.imagePath || "",
    stock,
    status: data.status === "soldout" || stock === 0 ? "soldout" : "available",
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

/** Realtime listener. Return fungsi unsubscribe. */
export function subscribeProducts(onData, onError) {
  if (mode === "demo") {
    const t = setTimeout(() => onData(DEMO_PRODUCTS.map((p) => ({ ...p }))), 400);
    return () => clearTimeout(t);
  }
  if (!fb) {
    setTimeout(() => onError?.(sdkError || new Error("Firebase tidak tersedia")), 0);
    return () => {};
  }
  const { collection, onSnapshot } = fb.fsM;
  return onSnapshot(
    collection(fb.db, "products"),
    (snap) => onData(snap.docs.map((d) => normalizeProduct(d.id, d.data({ serverTimestamps: "estimate" })))),
    (err) => onError?.(err)
  );
}

export async function createProduct(data) {
  const { collection, addDoc, serverTimestamp } = requireFb().fsM;
  return addDoc(collection(fb.db, "products"), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateProduct(id, data) {
  const { doc, updateDoc, serverTimestamp } = requireFb().fsM;
  return updateDoc(doc(fb.db, "products", id), { ...data, updatedAt: serverTimestamp() });
}

export async function removeProduct(product) {
  const { doc, deleteDoc } = requireFb().fsM;
  await deleteDoc(doc(fb.db, "products", product.id));
  if (product.imagePath) await deleteImage(product.imagePath);
}

/* ------------------------------------------------------------------ */
/* Settings (settings/site)                                            */
/* ------------------------------------------------------------------ */
function mergeSettings(data = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    contactInformation: { ...DEFAULT_SETTINGS.contactInformation, ...(data.contactInformation || {}) },
  };
}

export function subscribeSettings(onData, onError) {
  if (mode === "demo") {
    setTimeout(() => onData(mergeSettings()), 0);
    return () => {};
  }
  if (!fb) {
    setTimeout(() => onData(mergeSettings()), 0);
    return () => {};
  }
  const { doc, onSnapshot } = fb.fsM;
  return onSnapshot(
    doc(fb.db, "settings", "site"),
    (snap) => onData(mergeSettings(snap.exists() ? snap.data() : {})),
    (err) => {
      onData(mergeSettings());
      onError?.(err);
    }
  );
}

export async function saveSettings(settings) {
  const { doc, setDoc, serverTimestamp } = requireFb().fsM;
  return setDoc(doc(fb.db, "settings", "site"), { ...settings, updatedAt: serverTimestamp() }, { merge: true });
}

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */
export function validateImage(file) {
  if (!IMAGE_RULES.types.includes(file.type)) return "Format gambar harus JPG, PNG, atau WebP.";
  if (file.size > IMAGE_RULES.maxBytes) return `Ukuran gambar maksimal ${IMAGE_RULES.maxBytes / 1024 / 1024} MB.`;
  return null;
}

export async function uploadProductImage(file) {
  const problem = validateImage(file);
  if (problem) throw new Error(problem);
  const { ref, uploadBytes, getDownloadURL } = requireFb().stM;
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const r = ref(fb.storage, path);
  await uploadBytes(r, file, { contentType: file.type });
  return { url: await getDownloadURL(r), path };
}

export async function deleteImage(path) {
  if (!fb || !path) return;
  try {
    const { ref, deleteObject } = fb.stM;
    await deleteObject(ref(fb.storage, path));
  } catch (err) {
    console.warn("Gagal menghapus gambar lama", err);
  }
}

/* ------------------------------------------------------------------ */
/* Auth (admin)                                                        */
/* ------------------------------------------------------------------ */
export function onAuthChange(callback) {
  if (!fb) {
    setTimeout(() => callback(null), 0);
    return () => {};
  }
  return fb.authM.onAuthStateChanged(fb.auth, callback);
}

export async function login(email, password) {
  const { signInWithEmailAndPassword } = requireFb().authM;
  return (await signInWithEmailAndPassword(fb.auth, email, password)).user;
}

export async function logout() {
  if (fb) await fb.authM.signOut(fb.auth);
}

/** Admin = ada dokumen admins/{uid} (dibuat manual di Console; lihat README). */
export async function checkAdmin(user) {
  const { doc, getDoc } = requireFb().fsM;
  const snap = await getDoc(doc(fb.db, "admins", user.uid));
  return snap.exists();
}
