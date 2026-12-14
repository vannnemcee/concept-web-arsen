import { hydrateIcons } from "./icons.js";
import {
  mode, onAuthChange, checkAdmin, logout, subscribeProducts, subscribeSettings,
  createProduct, updateProduct, removeProduct, saveSettings,
  uploadProductImage, deleteImage, validateImage, friendlyError,
} from "./firebase-service.js";
import { $, $$, escapeHtml, formatRupiah, placeholderImage, installImageFallback, toast, confirmDialog, debounce } from "./utils.js";
import { normalizeNumber, isValidNumber } from "./whatsapp.js";

hydrateIcons();

let products = [];
let editing = null;       // produk yang sedang diedit (null = tambah baru)
let pendingFile = null;
let started = false;
let productsReady = false;
let objectUrl = null;

const redirectToLogin = (query = "") => location.replace("login.html" + query);

/* ------------------------------------------------------------------ */
/* Proteksi halaman: wajib login + terdaftar sebagai admin             */
/* ------------------------------------------------------------------ */
onAuthChange(async (user) => {
  if (!user) return redirectToLogin();
  if (started) return;
  let isAdmin = false;
  try { isAdmin = await checkAdmin(user); } catch (err) { console.error(err); }
  if (!isAdmin) {
    await logout();
    return redirectToLogin("?denied=1");
  }
  started = true;
  $("#adminEmail").textContent = user.email || "";
  $("#authGate").hidden = true;
  if (mode === "demo") $("#demoBanner").hidden = false;
  $("#adminShell").hidden = false;
  route();
  startData();
});

$("#logoutBtn").addEventListener("click", async () => {
  await logout();
  redirectToLogin();
});

/* ------------------------------------------------------------------ */
/* Navigasi view + sidebar mobile                                      */
/* ------------------------------------------------------------------ */
const TITLES = { overview: "Dashboard", products: "Kelola Produk", settings: "Pengaturan" };
function route() {
  const view = TITLES[location.hash.slice(1)] ? location.hash.slice(1) : "overview";
  $$(".view").forEach((v) => (v.hidden = v.id !== `view-${view}`));
  $$(".sidebar-nav a[data-view]").forEach((a) => a.classList.toggle("is-active", a.dataset.view === view));
  $("#viewTitle").textContent = TITLES[view];
  setSidebar(false);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

const sidebar = $("#sidebar");
function setSidebar(open) {
  sidebar.classList.toggle("is-open", open);
  $("#scrim").classList.toggle("is-open", open);
  $("#sidebarToggle").setAttribute("aria-expanded", String(open));
}
$("#sidebarToggle").addEventListener("click", () => setSidebar(!sidebar.classList.contains("is-open")));
$("#scrim").addEventListener("click", () => setSidebar(false));

/* ------------------------------------------------------------------ */
/* Data realtime                                                       */
/* ------------------------------------------------------------------ */
function startData() {
  subscribeProducts(
    (list) => {
      products = list.sort((a, b) => b.createdAt - a.createdAt);
      productsReady = true;
      renderStats();
      renderRows();
      renderCategories();
    },
    (err) => {
      productsReady = true;
      showTableState("alert-triangle", "Gagal memuat produk", friendlyError(err));
    }
  );
  subscribeSettings(fillSettings, (err) => toast(friendlyError(err), "error"));
}

function renderStats() {
  const cats = new Set(products.map((p) => p.category)).size;
  const avail = products.filter((p) => p.status === "available").length;
  $("#statTotal").textContent = products.length;
  $("#statAvailable").textContent = avail;
  $("#statSoldout").textContent = products.length - avail;
  $("#statCategories").textContent = cats;
  const img = (p) => escapeHtml(p.imageUrl || placeholderImage(p.name));
  $("#recentList").innerHTML = products.length
    ? products.slice(0, 5).map((p) => `
      <li><img class="thumb" src="${img(p)}" alt="${escapeHtml(p.name)}"><div class="grow"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.category)} · ${formatRupiah(p.price)}</span></div>
      <span class="status status-${p.status}">${p.status === "available" ? "Tersedia" : "Habis"}</span></li>`).join("")
    : '<li class="empty-line">Belum ada produk.</li>';
}

/* ------------------------------------------------------------------ */
/* Tabel produk                                                        */
/* ------------------------------------------------------------------ */
const rows = $("#productRows");
installImageFallback(rows);
installImageFallback($("#recentList"));

function showTableState(iconName, title, text) {
  const box = $("#adminState");
  box.hidden = false;
  box.innerHTML = `<div class="state-icon" data-icon="${iconName}" data-size="26"></div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>`;
  hydrateIcons(box);
  rows.innerHTML = "";
}

function renderRows() {
  const q = $("#adminSearch").value.trim().toLowerCase();
  const list = products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  if (!products.length) return showTableState("package", "Belum ada produk", "Klik “Tambah Produk” untuk membuat produk pertama.");
  if (!list.length) return showTableState("search", "Tidak ditemukan", "Tidak ada produk yang cocok dengan pencarian.");
  $("#adminState").hidden = true;
  rows.innerHTML = list.map((p) => `
    <tr data-id="${escapeHtml(p.id)}">
      <td data-label="Produk"><div class="cell-product"><img class="thumb" src="${escapeHtml(p.imageUrl || placeholderImage(p.name))}" alt="${escapeHtml(p.name)}" loading="lazy"><strong>${escapeHtml(p.name)}</strong></div></td>
      <td data-label="Harga">${formatRupiah(p.price)}</td>
      <td data-label="Kategori">${escapeHtml(p.category)}</td>
      <td data-label="Stok">${p.stock ?? "–"}</td>
      <td data-label="Status"><span class="status status-${p.status}">${p.status === "available" ? "Tersedia" : "Habis"}</span></td>
      <td class="col-actions" data-label="Aksi">
        <button type="button" class="icon-btn sm" data-edit aria-label="Edit ${escapeHtml(p.name)}"><span data-icon="pencil" data-size="16"></span></button>
        <button type="button" class="icon-btn sm danger" data-delete aria-label="Hapus ${escapeHtml(p.name)}"><span data-icon="trash" data-size="16"></span></button>
      </td>
    </tr>`).join("");
  hydrateIcons(rows);
}
$("#adminSearch").addEventListener("input", debounce(renderRows, 150));

rows.addEventListener("click", async (e) => {
  const tr = e.target.closest("tr[data-id]");
  if (!tr) return;
  const product = products.find((p) => p.id === tr.dataset.id);
  if (!product) return;
  if (e.target.closest("[data-edit]")) openForm(product);
  if (e.target.closest("[data-delete]")) {
    const ok = await confirmDialog({
      title: "Hapus produk?",
      message: `Produk “${product.name}” akan dihapus permanen dan hilang dari website. Tindakan ini tidak dapat dibatalkan.`,
      confirmText: "Ya, hapus", danger: true,
    });
    if (!ok) return;
    try {
      await removeProduct(product);
      toast("Produk berhasil dihapus.", "success");
    } catch (err) {
      toast(friendlyError(err), "error");
    }
  }
});

function renderCategories() {
  $("#categoryList").innerHTML = [...new Set(products.map((p) => p.category))].map((c) => `<option value="${escapeHtml(c)}"></option>`).join("");
}

/* ------------------------------------------------------------------ */
/* Modal form produk                                                   */
/* ------------------------------------------------------------------ */
const modal = $("#formModal");
const form = $("#productForm");
const F = { name: $("#fName"), category: $("#fCategory"), price: $("#fPrice"), stock: $("#fStock"), status: $("#fStatus"), desc: $("#fDesc"), file: $("#fImageFile"), url: $("#fImageUrl"), preview: $("#imgPreview") };
installImageFallback(form);
let closeTimer;

function setFieldError(id, message) {
  const err = $(`#${id}Error`);
  if (err) err.textContent = message || "";
  $(`#${id}`)?.classList.toggle("is-invalid", !!message);
}
function clearErrors() { $$(".field-error", form).forEach((e) => (e.textContent = "")); $$(".is-invalid", form).forEach((e) => e.classList.remove("is-invalid")); }

function updatePreview() {
  let src = "";
  if (pendingFile) src = objectUrl;
  else src = F.url.value.trim() || (editing?.imageUrl?.startsWith("data:") ? editing.imageUrl : "");
  delete F.preview.dataset.fallback;
  F.preview.src = src || placeholderImage(F.name.value || "A");
}

function openForm(product = null) {
  editing = product;
  pendingFile = null;
  if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
  form.reset();
  clearErrors();
  $("#formTitle").textContent = product ? "Edit Produk" : "Tambah Produk";
  if (product) {
    F.name.value = product.name; F.category.value = product.category; F.price.value = product.price; F.stock.value = product.stock ?? "";
    F.status.value = product.status; F.desc.value = product.description; F.url.value = product.imageUrl.startsWith("data:") ? "" : product.imageUrl;
  }
  updatePreview();
  clearTimeout(closeTimer);
  modal.hidden = false;
  document.body.classList.add("no-scroll");
  void modal.offsetWidth;
  modal.classList.add("is-open");
  F.name.focus();
}

function closeForm() {
  if (modal.hidden || !modal.classList.contains("is-open")) return;
  modal.classList.remove("is-open");
  closeTimer = setTimeout(() => { modal.hidden = true; document.body.classList.remove("no-scroll"); }, 240);
}

$("#addProductBtn").addEventListener("click", () => openForm());
modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeForm(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeForm(); });

F.file.addEventListener("change", () => {
  setFieldError("fImageFile", "");
  const file = F.file.files[0];
  if (!file) return;
  const problem = validateImage(file);
  if (problem) { F.file.value = ""; pendingFile = null; setFieldError("fImageFile", problem); return updatePreview(); }
  pendingFile = file;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  updatePreview();
});
F.url.addEventListener("input", debounce(updatePreview, 300));
// Sinkronkan status dengan stok: 0 -> Habis, >0 -> Tersedia
F.stock.addEventListener("input", () => {
  if (F.stock.value === "") return;
  F.status.value = Number(F.stock.value) <= 0 ? "soldout" : "available";
});
F.name.addEventListener("input", debounce(() => { if (!pendingFile && !F.url.value.trim()) updatePreview(); }, 300));

function validateProduct() {
  const errors = {};
  const name = F.name.value.trim(), category = F.category.value.trim(), desc = F.desc.value.trim(), url = F.url.value.trim();
  const price = Number(F.price.value);
  const stock = Number(F.stock.value);
  if (F.stock.value === "" || !Number.isInteger(stock) || stock < 0 || stock > 100000) errors.fStock = "Stok harus bilangan bulat 0 – 100.000.";
  if (name.length < 2 || name.length > 80) errors.fName = "Nama produk 2–80 karakter.";
  if (category.length < 2 || category.length > 40) errors.fCategory = "Kategori 2–40 karakter.";
  if (F.price.value === "" || !Number.isInteger(price) || price < 0 || price > 100000000) errors.fPrice = "Harga harus bilangan bulat 0 – 100.000.000.";
  if (desc.length < 5) errors.fDesc = "Deskripsi minimal 5 karakter.";
  if (url) {
    try { if (!/^https?:$/.test(new URL(url).protocol)) throw 0; } catch { errors.fImageUrl = "URL harus diawali http:// atau https://"; }
  }
  return errors;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearErrors();
  const errors = validateProduct();
  Object.entries(errors).forEach(([id, msg]) => setFieldError(id, msg));
  if (Object.keys(errors).length) { form.querySelector(".is-invalid")?.focus(); return; }

  const btn = $("#saveProductBtn");
  btn.disabled = true;
  btn.textContent = pendingFile ? "Mengunggah…" : "Menyimpan…";
  try {
    let imageUrl = F.url.value.trim();
    // Gambar lokal (data URL, mode demo) tidak ditampilkan di kolom URL; pertahankan bila tidak diganti.
    if (!imageUrl && !pendingFile && editing?.imageUrl?.startsWith("data:")) imageUrl = editing.imageUrl;
    let imagePath = editing?.imagePath || "";
    let oldPath = "";
    if (pendingFile) {
      const up = await uploadProductImage(pendingFile);
      imageUrl = up.url;
      oldPath = imagePath;
      imagePath = up.path;
    } else if (editing && imageUrl !== editing.imageUrl) {
      oldPath = imagePath; // URL diganti/dikosongkan -> gambar upload lama tidak dipakai lagi
      imagePath = "";
    }
    const stock = Number(F.stock.value);
    const payload = {
      name: F.name.value.trim(), category: F.category.value.trim(), price: Number(F.price.value), stock,
      description: F.desc.value.trim(), status: stock === 0 ? "soldout" : F.status.value, imageUrl, imagePath,
    };
    if (editing) await updateProduct(editing.id, payload);
    else await createProduct(payload);
    if (oldPath) deleteImage(oldPath);
    toast(editing ? "Produk berhasil diperbarui." : "Produk berhasil ditambahkan.", "success");
    closeForm();
  } catch (err) {
    toast(friendlyError(err), "error", 6000);
  } finally {
    btn.disabled = false;
    btn.textContent = "Simpan";
  }
});

/* ------------------------------------------------------------------ */
/* Pengaturan website                                                  */
/* ------------------------------------------------------------------ */
const S = { name: $("#sName"), desc: $("#sDesc"), wa: $("#sWa"), email: $("#sEmail"), hours: $("#sHours"), address: $("#sAddress") };
const settingsForm = $("#settingsForm");

function fillSettings(s) {
  if (settingsForm.contains(document.activeElement) && document.activeElement !== document.body) return; // jangan timpa saat mengetik
  const c = s.contactInformation || {};
  S.name.value = s.storeName; S.desc.value = s.storeDescription; S.wa.value = s.whatsappNumber;
  S.email.value = c.email || ""; S.hours.value = c.hours || ""; S.address.value = c.address || "";
  $$("[data-store-name]").forEach((el) => (el.textContent = s.storeName));
}

settingsForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  $$(".field-error", settingsForm).forEach((x) => (x.textContent = ""));
  $$(".is-invalid", settingsForm).forEach((x) => x.classList.remove("is-invalid"));
  const errors = {};
  const name = S.name.value.trim(), wa = S.wa.value.trim(), email = S.email.value.trim();
  if (name.length < 2) errors.sName = "Nama toko minimal 2 karakter.";
  if (wa && !isValidNumber(wa)) errors.sWa = "Nomor WhatsApp tidak valid (9–15 digit).";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.sEmail = "Format email tidak valid.";
  Object.entries(errors).forEach(([id, msg]) => setFieldError(id, msg));
  if (Object.keys(errors).length) return;

  const btn = $("#saveSettingsBtn");
  btn.disabled = true;
  try {
    await saveSettings({
      storeName: name,
      storeDescription: S.desc.value.trim(),
      whatsappNumber: wa ? normalizeNumber(wa) : "",
      contactInformation: { email, hours: S.hours.value.trim(), address: S.address.value.trim() },
    });
    toast("Pengaturan berhasil disimpan.", "success");
  } catch (err) {
    toast(friendlyError(err), "error");
  } finally {
    btn.disabled = false;
  }
});
