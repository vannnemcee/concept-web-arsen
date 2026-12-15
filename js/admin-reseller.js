/**
 * Admin: menu "Harga Reseller" (daftar & edit cepat) dan "Akun Reseller" (buat akun custom).
 */
import { hydrateIcons } from "./icons.js";
import {
  mode, subscribeProducts, subscribeResellerPrices, saveResellerPrices,
  subscribeResellers, createReseller, setResellerActive, deleteReseller, changeResellerPassword, friendlyError,
} from "./firebase-service.js";
import { $, escapeHtml, formatRupiah, placeholderImage, installImageFallback, toast, confirmDialog } from "./utils.js";

let products = [];
let rprices = {};
let resellers = [];

export function initResellerAdmin() {
  subscribeProducts((list) => { products = list; renderPrices(); }, () => {});
  subscribeResellerPrices((map) => { rprices = map; renderPrices(); }, (err) => showState("rpriceState", "alert-triangle", "Gagal memuat harga reseller", friendlyError(err)));
  subscribeResellers((list) => { resellers = list; renderResellers(); }, (err) => showState("resellerState", "alert-triangle", "Gagal memuat akun reseller", friendlyError(err)));
}

function showState(id, iconName, title, text) {
  const box = $(`#${id}`);
  box.hidden = false;
  box.innerHTML = `<div class="state-icon" data-icon="${iconName}" data-size="26"></div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>`;
  hydrateIcons(box);
}

/* ------------------------------------------------------------------ */
/* Daftar harga reseller                                               */
/* ------------------------------------------------------------------ */
const priceBody = $("#rpriceRows");
installImageFallback(priceBody);

const diffText = (pub, val) => {
  if (val === null || val === undefined || val === "") return "–";
  const d = pub - Number(val);
  return `${formatRupiah(d)} (${pub ? Math.round((d / pub) * 100) : 0}%)`;
};

function renderPrices() {
  const entries = [];
  products.forEach((p) => {
    const rp = rprices[p.id] || {};
    if (p.variants.length) p.variants.forEach((v, i) => entries.push({ p, key: v.id, label: v.name, pub: v.price, val: rp.variants?.[v.id], first: i === 0, span: p.variants.length }));
    else entries.push({ p, key: "base", label: "–", pub: p.price, val: rp.base, first: true, span: 1 });
  });
  const box = $("#rpriceState");
  if (!entries.length) {
    priceBody.innerHTML = "";
    return showState("rpriceState", "package", "Belum ada produk", "Tambahkan produk terlebih dahulu di menu Produk.");
  }
  box.hidden = true;
  if (priceBody.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; // jangan timpa saat mengetik
  priceBody.innerHTML = entries.map((r) => `
    <tr data-pid="${escapeHtml(r.p.id)}" data-key="${escapeHtml(r.key)}" data-pub="${r.pub}">
      <td data-label="Produk"><div class="cell-product"><img class="thumb" src="${escapeHtml(r.p.imageUrl || placeholderImage(r.p.name))}" alt="${escapeHtml(r.p.name)}" loading="lazy"><div class="cell-name"><strong>${escapeHtml(r.p.name)}</strong><small class="muted">${escapeHtml(r.p.category)}</small></div></div></td>
      <td data-label="Varian">${escapeHtml(r.label)}</td>
      <td data-label="Harga Publik">${formatRupiah(r.pub)}</td>
      <td data-label="Harga Reseller"><input class="input price-input" type="number" min="0" max="${r.pub}" step="1" inputmode="numeric" value="${r.val ?? ""}" placeholder="Belum diatur" aria-label="Harga reseller ${escapeHtml(r.p.name)} ${escapeHtml(r.label)}"></td>
      <td data-label="Selisih" class="diff-cell">${diffText(r.pub, r.val)}</td>
    </tr>`).join("");
}

priceBody.addEventListener("change", async (e) => {
  const input = e.target.closest(".price-input");
  if (!input) return;
  const tr = input.closest("tr");
  const pub = Number(tr.dataset.pub);
  const raw = input.value.trim();
  if (raw !== "" && (!Number.isInteger(Number(raw)) || Number(raw) < 0 || Number(raw) > pub)) {
    toast("Harga reseller harus bilangan bulat dan tidak boleh melebihi harga publik.", "error");
    renderPrices();
    return;
  }
  const cur = rprices[tr.dataset.pid] || { base: null, variants: {} };
  const next = { base: cur.base ?? null, variants: { ...(cur.variants || {}) } };
  const value = raw === "" ? null : Number(raw);
  if (tr.dataset.key === "base") next.base = value;
  else if (value === null) delete next.variants[tr.dataset.key];
  else next.variants[tr.dataset.key] = value;
  $(".diff-cell", tr).textContent = diffText(pub, value);
  try {
    await saveResellerPrices(tr.dataset.pid, next);
    toast("Harga reseller disimpan.", "success", 1800);
  } catch (err) {
    toast(friendlyError(err), "error");
  }
});

/* ------------------------------------------------------------------ */
/* Akun reseller                                                       */
/* ------------------------------------------------------------------ */
const form = $("#resellerForm");
const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "–");

function renderResellers() {
  const body = $("#resellerRows");
  const box = $("#resellerState");
  if (!resellers.length) {
    body.innerHTML = "";
    return showState("resellerState", "users", "Belum ada akun reseller", "Buat akun pertama lewat formulir di atas.");
  }
  box.hidden = true;
  body.innerHTML = resellers.map((r) => `
    <tr data-id="${escapeHtml(r.id)}">
      <td data-label="Nama"><strong>${escapeHtml(r.name)}</strong></td>
      <td data-label="Email">${escapeHtml(r.email)}</td>
      <td data-label="Status"><span class="status status-${r.active ? "available" : "soldout"}">${r.active ? "Aktif" : "Nonaktif"}</span></td>
      <td data-label="Dibuat">${fmtDate(r.createdAt)}</td>
      <td class="col-actions" data-label="Aksi">
        <button type="button" class="icon-btn sm" data-toggle aria-label="${r.active ? "Nonaktifkan" : "Aktifkan"} ${escapeHtml(r.name)}" title="${r.active ? "Nonaktifkan" : "Aktifkan"}"><span data-icon="power" data-size="16"></span></button>
        <button type="button" class="icon-btn sm" data-password aria-label="${mode === "demo" ? "Ubah" : "Reset"} password ${escapeHtml(r.name)}" title="${mode === "demo" ? "Ubah password" : "Kirim email reset password"}"><span data-icon="lock" data-size="16"></span></button>
        <button type="button" class="icon-btn sm danger" data-delete aria-label="Hapus ${escapeHtml(r.name)}"><span data-icon="trash" data-size="16"></span></button>
      </td>
    </tr>`).join("");
  hydrateIcons(body);
}

const err = (id, msg) => { $(`#${id}Error`).textContent = msg || ""; $(`#${id}`).classList.toggle("is-invalid", !!msg); };
const randomPassword = () => {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(10));
  return [...bytes].map((n) => chars[n % chars.length]).join("");
};

$("#genPassBtn").addEventListener("click", () => { $("#rPassword").value = randomPassword(); err("rPassword", ""); });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("#rName").value.trim(), email = $("#rEmail").value.trim(), password = $("#rPassword").value;
  err("rName", name.length >= 2 && name.length <= 50 ? "" : "Nama 2–50 karakter.");
  err("rEmail", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Format email tidak valid.");
  err("rPassword", password.length >= 6 && password.length <= 64 ? "" : "Password 6–64 karakter.");
  if (form.querySelector(".is-invalid")) return;

  const btn = $("#createResellerBtn");
  btn.disabled = true;
  try {
    await createReseller({ name, email, password });
    $("#credText").textContent = `Email    : ${email.toLowerCase()}\nPassword : ${password}`;
    $("#credBox").hidden = false;
    form.reset();
    toast("Akun reseller berhasil dibuat.", "success");
  } catch (e2) {
    toast(friendlyError(e2), "error", 6000);
  } finally {
    btn.disabled = false;
  }
});

$("#copyCredBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#credText").textContent);
    toast("Data akun disalin.", "success", 1800);
  } catch { toast("Tidak dapat menyalin otomatis. Salin manual.", "error"); }
});

/* ----- Aksi pada tabel ----- */
const pwModal = $("#pwModal");
const pwForm = $("#pwForm");
let pwTarget = null;
let pwTimer;

function openPw(reseller) {
  pwTarget = reseller;
  $("#pwFor").textContent = `${reseller.name} (${reseller.email})`;
  $("#pwNew").value = "";
  $("#pwNewError").textContent = "";
  clearTimeout(pwTimer);
  pwModal.hidden = false;
  void pwModal.offsetWidth;
  pwModal.classList.add("is-open");
  $("#pwNew").focus();
}
function closePw() {
  pwModal.classList.remove("is-open");
  pwTimer = setTimeout(() => { pwModal.hidden = true; }, 240);
}
pwModal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closePw(); });
pwForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("#pwNew").value;
  if (pw.length < 6 || pw.length > 64) { $("#pwNewError").textContent = "Password 6–64 karakter."; return; }
  try {
    await changeResellerPassword(pwTarget, pw);
    toast("Password diubah.", "success");
    closePw();
  } catch (e2) { toast(friendlyError(e2), "error"); }
});

$("#resellerRows").addEventListener("click", async (e) => {
  const tr = e.target.closest("tr[data-id]");
  if (!tr) return;
  const r = resellers.find((x) => x.id === tr.dataset.id);
  if (!r) return;
  try {
    if (e.target.closest("[data-toggle]")) {
      await setResellerActive(r.id, !r.active);
      toast(r.active ? "Akun dinonaktifkan." : "Akun diaktifkan.", "success", 2000);
    } else if (e.target.closest("[data-password]")) {
      if (mode === "demo") return openPw(r);
      const ok = await confirmDialog({ title: "Kirim reset password?", message: `Email reset password akan dikirim ke ${r.email}.`, confirmText: "Kirim" });
      if (ok) { await changeResellerPassword(r); toast("Email reset password dikirim.", "success"); }
    } else if (e.target.closest("[data-delete]")) {
      const ok = await confirmDialog({ title: "Hapus akun reseller?", message: `Akses ${r.name} (${r.email}) akan dicabut dan tidak bisa login lagi.`, confirmText: "Ya, hapus", danger: true });
      if (ok) { await deleteReseller(r.id); toast("Akun reseller dihapus.", "success"); }
    }
  } catch (e2) { toast(friendlyError(e2), "error"); }
});
