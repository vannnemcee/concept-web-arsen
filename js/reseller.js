import { hydrateIcons } from "./icons.js";
import {
  mode, onAuthChange, resolveRole, logout, subscribeProducts, subscribeResellerPrices, subscribeSettings, friendlyError,
} from "./firebase-service.js";
import { $, escapeHtml, formatRupiah, placeholderImage, installImageFallback, toast, debounce } from "./utils.js";
import { buildWhatsAppUrl, normalizeNumber } from "./whatsapp.js";

hydrateIcons();

let products = [];
let rprices = {};
let settings = { storeName: "Arsen Store", whatsappNumber: "" };
let profile = null;
let started = false;
let pricesError = null;

const redirectToLogin = (q = "") => location.replace("../admin/login.html" + q);

onAuthChange(async (user) => {
  if (!user) return redirectToLogin();
  if (started) return;
  let r = { role: null };
  try { r = await resolveRole(user); } catch (e) { console.error(e); }
  if (r.role === "admin") return location.replace("../admin/dashboard.html");
  if (r.role !== "reseller") {
    await logout();
    return redirectToLogin("?denied=1");
  }
  started = true;
  profile = r.profile;
  $("#resellerName").textContent = profile.name || user.email || "";
  $("#authGate").hidden = true;
  if (mode === "demo") $("#demoBanner").hidden = false;
  $("#resellerShell").hidden = false;
  start();
});

$("#logoutBtn").addEventListener("click", async () => {
  await logout();
  redirectToLogin();
});

function start() {
  subscribeProducts((list) => { products = list; render(); }, (e) => showState("alert-triangle", "Gagal memuat produk", friendlyError(e)));
  subscribeResellerPrices((m) => { rprices = m; pricesError = null; render(); }, (e) => { pricesError = e; render(); });
  subscribeSettings((s) => {
    settings = s;
    document.querySelectorAll("[data-store-name]").forEach((el) => (el.textContent = s.storeName));
  });
}

const body = $("#rsRows");
installImageFallback(body);

function showState(iconName, title, text) {
  const box = $("#rsState");
  box.hidden = false;
  box.innerHTML = `<div class="state-icon" data-icon="${iconName}" data-size="26"></div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>`;
  hydrateIcons(box);
  body.innerHTML = "";
}

/** Satu baris per varian (atau per produk bila tanpa varian). */
function buildEntries() {
  const out = [];
  products.forEach((p) => {
    const rp = rprices[p.id] || {};
    if (p.variants.length) {
      p.variants.forEach((v) => out.push({ p, variant: v, label: v.name, pub: v.price, val: rp.variants?.[v.id] }));
    } else {
      out.push({ p, variant: null, label: "–", pub: p.price, val: rp.base });
    }
  });
  return out.sort((a, b) => a.p.name.localeCompare(b.p.name) || a.pub - b.pub);
}

const savingPct = (e) => (typeof e.val === "number" && e.pub > 0 ? Math.round(((e.pub - e.val) / e.pub) * 100) : null);

function render() {
  if (pricesError) return showState("lock", "Harga reseller tidak dapat dimuat", friendlyError(pricesError));
  const all = buildEntries();
  const q = $("#rsSearch").value.trim().toLowerCase();
  const list = all.filter((e) => !q || e.p.name.toLowerCase().includes(q) || e.p.category.toLowerCase().includes(q));

  const priced = all.filter((e) => savingPct(e) !== null);
  const pcts = priced.map(savingPct);
  $("#rsItems").textContent = all.length;
  $("#rsAvailable").textContent = all.filter((e) => e.p.status === "available").length;
  $("#rsAvg").textContent = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) + "%" : "–";
  $("#rsMax").textContent = pcts.length ? Math.max(...pcts) + "%" : "–";

  if (!all.length) return showState("package", "Belum ada produk", "Produk akan tampil setelah admin menambahkannya.");
  if (!list.length) return showState("search", "Tidak ditemukan", "Tidak ada produk yang cocok dengan pencarian.");
  $("#rsState").hidden = true;

  body.innerHTML = list.map((e, i) => {
    const pct = savingPct(e);
    const hasPrice = typeof e.val === "number";
    return `
    <tr data-i="${i}" data-pid="${escapeHtml(e.p.id)}" data-vid="${escapeHtml(e.variant?.id || "")}">
      <td data-label="Produk"><div class="cell-product"><img class="thumb" src="${escapeHtml(e.p.imageUrl || placeholderImage(e.p.name))}" alt="${escapeHtml(e.p.name)}" loading="lazy"><div class="cell-name"><strong>${escapeHtml(e.p.name)}</strong><small class="muted">${escapeHtml(e.p.category)}${e.p.status === "soldout" ? " · Habis" : e.p.stock !== null ? ` · Stok ${e.p.stock}` : ""}</small></div></div></td>
      <td data-label="Varian">${escapeHtml(e.label)}</td>
      <td data-label="Harga Publik"><span class="price-old">${formatRupiah(e.pub)}</span></td>
      <td data-label="Harga Reseller">${hasPrice ? `<strong class="price-reseller">${formatRupiah(e.val)}</strong>` : '<span class="muted">Belum diatur</span>'}</td>
      <td data-label="Hemat">${hasPrice ? `<div class="save-cell"><span>${formatRupiah(e.pub - e.val)} <small>(${pct}%)</small></span><div class="save-bar" aria-hidden="true"><i style="width:${Math.min(100, pct)}%"></i></div></div>` : "–"}</td>
      <td class="col-actions" data-label="Order"><button type="button" class="btn btn-outline btn-sm" data-order ${e.p.status === "soldout" ? "disabled" : ""}><span data-icon="message-circle" data-size="16"></span>Order</button></td>
    </tr>`;
  }).join("");
  hydrateIcons(body);
  body._entries = list;
}

$("#rsSearch").addEventListener("input", debounce(render, 150));

body.addEventListener("click", (ev) => {
  const btn = ev.target.closest("[data-order]");
  if (!btn) return;
  const entry = body._entries?.[Number(btn.closest("tr").dataset.i)];
  if (!entry) return;
  const number = normalizeNumber(settings.whatsappNumber);
  if (!number) return toast("Nomor WhatsApp admin belum diatur.", "error");
  const price = typeof entry.val === "number" ? entry.val : entry.pub;
  const msg = [
    `Halo ${settings.storeName}!`,
    "",
    `Saya reseller (${profile?.name || "reseller"}) dan ingin order:`,
    "",
    `Nama Produk: ${entry.p.name}`,
    ...(entry.variant ? [`Varian: ${entry.variant.name}`] : []),
    `Harga Reseller: ${formatRupiah(price)}`,
    "",
    "Apakah stok masih tersedia?",
    "",
    "Terima kasih.",
  ].join("\n");
  window.open(buildWhatsAppUrl(number, msg), "_blank", "noopener");
});
