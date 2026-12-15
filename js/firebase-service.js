/**
 * Lapisan layanan Firebase (Firestore, Auth, Storage).
 * Seluruh halaman hanya berbicara ke modul ini, tidak langsung ke SDK.
 *
 * - Mode "firebase": config sudah diisi -> data nyata + realtime listener.
 * - Mode "demo": config belum diisi -> penyimpanan LOKAL (localStorage) + akun admin
 *   sementara (DEMO_ADMIN). Hanya untuk pengembangan; tidak aman untuk produksi.
 */
import { firebaseConfig, isFirebaseConfigured, DEFAULT_SETTINGS, DEMO_ADMIN } from "./firebase-config.js";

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
    fb = { auth: authM.getAuth(app), db: fsM.getFirestore(app), storage: stM.getStorage(app), authM, fsM, stM, appM };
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
    "auth/email-already-in-use": "Email sudah terdaftar.",
    "auth/weak-password": "Password terlalu lemah (minimal 6 karakter).",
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
const V = (id, name, price) => ({ id, name, price });
const DEMO_PRODUCTS = [
  ["Spotify Premium", "Music", 8000, "available", "Contoh produk (mode demo). Akses musik tanpa iklan dan unduh offline.", 20, [V("7d", "7 Hari", 8000), V("1m", "1 Bulan", 25000)]],
  ["Netflix Premium", "Streaming", 15000, "available", "Contoh produk (mode demo). Nonton film dan serial kualitas tinggi.", 12, [V("7d", "7 Hari", 15000), V("1m", "1 Bulan", 45000)]],
  ["YouTube Premium", "Streaming", 20000, "available", "Contoh produk (mode demo). Video tanpa iklan dan pemutaran di latar belakang.", 8],
  ["Canva Pro", "Design", 15000, "available", "Contoh produk (mode demo). Template premium dan fitur desain lengkap.", 15],
  ["Apple Music", "Music", 30000, "soldout", "Contoh produk (mode demo). Status habis untuk menguji tampilan stok kosong.", 0],
  ["Disney+ Hotstar", "Streaming", 35000, "available", "Contoh produk (mode demo). Tontonan keluarga dan film populer.", 3],
].map(([name, category, price, status, description, stock, variants = []], i) => ({
  id: `demo-${i + 1}`, name, category, price, status, description, stock, variants, imageUrl: "", imagePath: "", createdAt: Date.now() - i * 1000, updatedAt: Date.now(),
}));
/** Harga reseller contoh (hanya mode demo). Format: {base, variants:{idVarian: harga}} */
const DEMO_RPRICES = {
  "demo-1": { base: null, variants: { "7d": 5000, "1m": 18000 } },
  "demo-2": { base: null, variants: { "7d": 11000, "1m": 35000 } },
  "demo-3": { base: 15000, variants: {} },
  "demo-4": { base: 10000, variants: {} },
  "demo-5": { base: 24000, variants: {} },
  "demo-6": { base: 28000, variants: {} },
};

/* ------------------------------------------------------------------ */
/* Penyimpanan LOKAL sementara (mode demo, tanpa Firebase)             */
/* Data & sesi admin hanya ada di browser ini (localStorage).          */
/* ------------------------------------------------------------------ */
const LS_PRODUCTS = "arsen-demo-products";
const LS_SETTINGS = "arsen-demo-settings";
const SS_SESSION = "arsen-demo-session";
const LS_RPRICES = "arsen-demo-reseller-prices";
const LS_RESELLERS = "arsen-demo-resellers";
const demoBus = new EventTarget();
const emit = (type) => demoBus.dispatchEvent(new Event(type));

function demoRead() {
  try {
    const raw = localStorage.getItem(LS_PRODUCTS);
    if (raw) return JSON.parse(raw);
  } catch (_) { /* abaikan, pakai seed */ }
  return DEMO_PRODUCTS.map((p) => ({ ...p }));
}
function demoWrite(list) {
  try {
    localStorage.setItem(LS_PRODUCTS, JSON.stringify(list));
  } catch (_) {
    throw new Error("Penyimpanan lokal browser penuh. Gunakan gambar lebih kecil atau hapus produk lama.");
  }
  emit("products");
}
function demoSettingsRead() {
  try { return JSON.parse(localStorage.getItem(LS_SETTINGS) || "{}"); } catch (_) { return {}; }
}

/** Listener lokal yang ikut sinkron antar-tab. */
function demoListen(type, storageKey, push, delay = 0) {
  const t = setTimeout(push, delay);
  demoBus.addEventListener(type, push);
  const onStorage = (e) => { if (e.key === storageKey) push(); };
  window.addEventListener("storage", onStorage);
  return () => { clearTimeout(t); demoBus.removeEventListener(type, push); window.removeEventListener("storage", onStorage); };
}

function fileToSquareDataUrl(file, size = 640) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, size, size);
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Gambar tidak dapat dibaca.")); };
    img.src = url;
  });
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */
const toMillis = (v) => (v?.toMillis ? v.toMillis() : typeof v === "number" ? v : 0);

function normalizeProduct(id, data) {
  const variants = Array.isArray(data.variants)
    ? data.variants.filter((v) => v && v.name).map((v, i) => ({ id: String(v.id || `v${i}`), name: String(v.name), price: Number(v.price) || 0 }))
    : [];
  // stock: null = produk lama tanpa data stok (stok tidak ditampilkan)
  const stock = data.stock === undefined || data.stock === null || !Number.isFinite(Number(data.stock)) ? null : Math.max(0, Math.floor(Number(data.stock)));
  return {
    id,
    name: data.name || "",
    category: data.category || "Lainnya",
    price: variants.length ? Math.min(...variants.map((v) => v.price)) : Number(data.price) || 0,
    variants,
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
    return demoListen("products", LS_PRODUCTS, () => onData(demoRead().map((p) => normalizeProduct(p.id, p))), 350);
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
  if (mode === "demo") {
    const now = Date.now();
    const id = "local-" + now.toString(36);
    demoWrite([{ ...data, id, createdAt: now, updatedAt: now }, ...demoRead()]);
    return id;
  }
  const { collection, addDoc, serverTimestamp } = requireFb().fsM;
  return (await addDoc(collection(fb.db, "products"), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })).id;
}

export async function updateProduct(id, data) {
  if (mode === "demo") return demoWrite(demoRead().map((p) => (p.id === id ? { ...p, ...data, updatedAt: Date.now() } : p)));
  const { doc, updateDoc, serverTimestamp } = requireFb().fsM;
  return updateDoc(doc(fb.db, "products", id), { ...data, updatedAt: serverTimestamp() });
}

export async function removeProduct(product) {
  if (mode === "demo") {
    demoWrite(demoRead().filter((p) => p.id !== product.id));
    return deleteResellerPrices(product.id);
  }
  const { doc, deleteDoc } = requireFb().fsM;
  await deleteDoc(doc(fb.db, "products", product.id));
  await deleteResellerPrices(product.id).catch(() => {});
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
    return demoListen("settings", LS_SETTINGS, () => onData(mergeSettings(demoSettingsRead())));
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
  if (mode === "demo") {
    localStorage.setItem(LS_SETTINGS, JSON.stringify({ ...demoSettingsRead(), ...settings }));
    return emit("settings");
  }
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
  if (mode === "demo") return { url: await fileToSquareDataUrl(file), path: "" };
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
/* Mode demo: akun admin SEMENTARA (lihat DEMO_ADMIN di firebase-config.js). */
const demoUser = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(SS_SESSION));
    return s && typeof s === "object" ? { uid: s.uid, email: s.email, role: s.role, displayName: s.name || "" } : null;
  } catch (_) { return null; }
};

export function onAuthChange(callback) {
  if (mode === "demo") {
    const cb = () => callback(demoUser());
    setTimeout(cb, 0);
    demoBus.addEventListener("auth", cb);
    return () => demoBus.removeEventListener("auth", cb);
  }
  if (!fb) {
    setTimeout(() => callback(null), 0);
    return () => {};
  }
  return fb.authM.onAuthStateChanged(fb.auth, callback);
}

export async function login(email, password) {
  if (mode === "demo") {
    const em = email.trim().toLowerCase();
    const startSession = (s) => { sessionStorage.setItem(SS_SESSION, JSON.stringify(s)); emit("auth"); return demoUser(); };
    if (em === DEMO_ADMIN.email && password === DEMO_ADMIN.password) {
      return startSession({ role: "admin", uid: "demo-admin", email: DEMO_ADMIN.email });
    }
    const r = readJson(LS_RESELLERS, []).find((x) => x.email === em && x.password === password);
    if (r) {
      if (r.active === false) throw Object.assign(new Error("Akun dinonaktifkan."), { code: "auth/user-disabled" });
      return startSession({ role: "reseller", uid: r.id, email: r.email, name: r.name });
    }
    throw Object.assign(new Error("Email atau password salah."), { code: "auth/invalid-credential" });
  }
  const { signInWithEmailAndPassword } = requireFb().authM;
  return (await signInWithEmailAndPassword(fb.auth, email, password)).user;
}

export async function logout() {
  if (mode === "demo") {
    sessionStorage.removeItem(SS_SESSION);
    return emit("auth");
  }
  if (fb) await fb.authM.signOut(fb.auth);
}

/** Admin = ada dokumen admins/{uid} (dibuat manual di Console; lihat README). */
export async function checkAdmin(user) {
  if (mode === "demo") return user?.uid === "demo-admin";
  const { doc, getDoc } = requireFb().fsM;
  const snap = await getDoc(doc(fb.db, "admins", user.uid));
  return snap.exists();
}

/* ------------------------------------------------------------------ */
/* Harga reseller (koleksi terpisah: TIDAK publik)                     */
/* Format dokumen resellerPrices/{productId}: { base, variants:{id:harga} } */
/* ------------------------------------------------------------------ */
const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) { return fallback; }
};
const writeJson = (key, value, evt) => {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (_) { throw new Error("Penyimpanan lokal browser penuh."); }
  emit(evt);
};

export function subscribeResellerPrices(onData, onError) {
  if (mode === "demo") {
    return demoListen("rprices", LS_RPRICES, () => onData(readJson(LS_RPRICES, DEMO_RPRICES)));
  }
  if (!fb) {
    setTimeout(() => onError?.(sdkError || new Error("Firebase tidak tersedia")), 0);
    return () => {};
  }
  const { collection, onSnapshot } = fb.fsM;
  return onSnapshot(
    collection(fb.db, "resellerPrices"),
    (snap) => {
      const map = {};
      snap.docs.forEach((d) => { map[d.id] = d.data(); });
      onData(map);
    },
    (err) => onError?.(err)
  );
}

export async function saveResellerPrices(productId, data) {
  const clean = { base: data.base ?? null, variants: data.variants || {} };
  if (mode === "demo") {
    const all = readJson(LS_RPRICES, DEMO_RPRICES);
    all[productId] = clean;
    return writeJson(LS_RPRICES, all, "rprices");
  }
  const { doc, setDoc, serverTimestamp } = requireFb().fsM;
  return setDoc(doc(fb.db, "resellerPrices", productId), { ...clean, updatedAt: serverTimestamp() });
}

export async function deleteResellerPrices(productId) {
  if (mode === "demo") {
    const all = readJson(LS_RPRICES, DEMO_RPRICES);
    delete all[productId];
    return writeJson(LS_RPRICES, all, "rprices");
  }
  const { doc, deleteDoc } = requireFb().fsM;
  return deleteDoc(doc(fb.db, "resellerPrices", productId));
}

/* ------------------------------------------------------------------ */
/* Akun reseller (dibuat admin dengan email & password custom)         */
/* Demo: disimpan lokal (password terlihat di localStorage = tidak aman). */
/* Firebase: dibuat lewat Firebase Auth (app sekunder agar admin tetap login) */
/* + dokumen resellers/{uid}. Password TIDAK disimpan di Firestore.    */
/* ------------------------------------------------------------------ */
const publicReseller = (r) => ({ id: r.id, name: r.name || "", email: r.email || "", active: r.active !== false, createdAt: toMillis(r.createdAt) });
const newestFirst = (a, b) => b.createdAt - a.createdAt;

export function subscribeResellers(onData, onError) {
  if (mode === "demo") {
    return demoListen("resellers", LS_RESELLERS, () => onData(readJson(LS_RESELLERS, []).map(publicReseller).sort(newestFirst)));
  }
  if (!fb) {
    setTimeout(() => onError?.(sdkError || new Error("Firebase tidak tersedia")), 0);
    return () => {};
  }
  const { collection, onSnapshot } = fb.fsM;
  return onSnapshot(
    collection(fb.db, "resellers"),
    (snap) => onData(snap.docs.map((d) => publicReseller({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })).sort(newestFirst)),
    (err) => onError?.(err)
  );
}

export async function createReseller({ name, email, password }) {
  email = email.trim().toLowerCase();
  if (mode === "demo") {
    const list = readJson(LS_RESELLERS, []);
    if (email === DEMO_ADMIN.email || list.some((r) => r.email === email)) {
      throw Object.assign(new Error("Email sudah terdaftar."), { code: "auth/email-already-in-use" });
    }
    const r = { id: "reseller-" + Date.now().toString(36), name, email, password, active: true, createdAt: Date.now() };
    return writeJson(LS_RESELLERS, [r, ...list], "resellers");
  }
  const f = requireFb();
  let secondary;
  try { secondary = f.appM.getApp("reseller-creator"); }
  catch (_) { secondary = f.appM.initializeApp(firebaseConfig, "reseller-creator"); }
  const secAuth = f.authM.getAuth(secondary);
  const cred = await f.authM.createUserWithEmailAndPassword(secAuth, email, password);
  await f.authM.signOut(secAuth);
  await f.fsM.setDoc(f.fsM.doc(f.db, "resellers", cred.user.uid), { name, email, active: true, createdAt: f.fsM.serverTimestamp() });
}

export async function setResellerActive(id, active) {
  if (mode === "demo") return writeJson(LS_RESELLERS, readJson(LS_RESELLERS, []).map((r) => (r.id === id ? { ...r, active } : r)), "resellers");
  const { doc, updateDoc } = requireFb().fsM;
  return updateDoc(doc(fb.db, "resellers", id), { active });
}

/** Menghapus akses reseller. (Di Firebase, user Auth tetap ada tetapi tidak punya akses lagi.) */
export async function deleteReseller(id) {
  if (mode === "demo") return writeJson(LS_RESELLERS, readJson(LS_RESELLERS, []).filter((r) => r.id !== id), "resellers");
  const { doc, deleteDoc } = requireFb().fsM;
  return deleteDoc(doc(fb.db, "resellers", id));
}

/** Demo: ganti password langsung. Firebase: kirim email reset password. */
export async function changeResellerPassword(reseller, newPassword) {
  if (mode === "demo") return writeJson(LS_RESELLERS, readJson(LS_RESELLERS, []).map((r) => (r.id === reseller.id ? { ...r, password: newPassword } : r)), "resellers");
  const f = requireFb();
  return f.authM.sendPasswordResetEmail(f.auth, reseller.email);
}

/** Profil reseller aktif untuk user yang login (null bila bukan reseller / nonaktif). */
export async function getReseller(user) {
  if (!user) return null;
  if (mode === "demo") {
    if (user.role !== "reseller") return null;
    const r = readJson(LS_RESELLERS, []).find((x) => x.id === user.uid);
    return r && r.active !== false ? publicReseller(r) : null;
  }
  const { doc, getDoc } = requireFb().fsM;
  const snap = await getDoc(doc(fb.db, "resellers", user.uid));
  if (!snap.exists() || snap.data().active === false) return null;
  return { id: snap.id, name: snap.data().name || "", email: snap.data().email || user.email || "" };
}

/** Tentukan peran: { role: "admin" | "reseller" | null, profile? } */
export async function resolveRole(user) {
  if (!user) return { role: null };
  if (await checkAdmin(user)) return { role: "admin" };
  const profile = await getReseller(user);
  return profile ? { role: "reseller", profile } : { role: null };
}
