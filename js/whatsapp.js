import { formatRupiah } from "./utils.js";
import { state } from "./state.js";

/** Normalisasi nomor ke format internasional tanpa "+" (mis. 08123 -> 628123). */
export function normalizeNumber(input) {
  let digits = String(input || "").replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits;
}

export function isValidNumber(input) {
  const n = normalizeNumber(input);
  return n.length >= 9 && n.length <= 15;
}

export function buildProductMessage(product, variant = null, storeName = state.settings.storeName) {
  return [
    `Halo ${storeName}!`,
    "",
    "Saya tertarik untuk membeli produk berikut:",
    "",
    `Nama Produk: ${product.name}`,
    ...(variant ? [`Varian: ${variant.name}`] : []),
    `Harga: ${formatRupiah(variant ? variant.price : product.price)}`,
    "",
    "Apakah produk tersebut masih tersedia?",
    "",
    "Terima kasih.",
  ].join("\n");
}

/** WhatsApp Click to Chat (wa.me) dengan pesan ter-encode. */
export function buildWhatsAppUrl(number, message = "") {
  const base = `https://wa.me/${normalizeNumber(number)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Buka WhatsApp admin di tab baru. Return false bila nomor belum diatur. */
export function openCheckout(product, variant = null) {
  const number = normalizeNumber(state.settings.whatsappNumber);
  if (!number) return false;
  window.open(buildWhatsAppUrl(number, buildProductMessage(product, variant)), "_blank", "noopener");
  return true;
}
