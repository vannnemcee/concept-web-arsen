import { hydrateIcons } from "./icons.js";
import { mode, subscribeSettings } from "./firebase-service.js";
import { state } from "./state.js";
import { initCatalog } from "./products.js";
import { buildWhatsAppUrl, normalizeNumber } from "./whatsapp.js";
import { $, $$, toast } from "./utils.js";
import { initAnimations, countTo } from "./animations.js";
import { initBackground } from "./background.js";

hydrateIcons();
initAnimations();
initBackground();

/* ---------- Mode demo banner ---------- */
if (mode === "demo") $("#demoBanner")?.removeAttribute("hidden");

/* ---------- Navbar ---------- */
const header = $("#siteHeader");
const navToggle = $("#navToggle");
const setNav = (open) => {
  header.classList.toggle("nav-open", open);
  navToggle?.setAttribute("aria-expanded", String(open));
};
navToggle?.addEventListener("click", () => setNav(!header.classList.contains("nav-open")));
$$("#navLinks a").forEach((a) => a.addEventListener("click", () => setNav(false)));
document.addEventListener("keydown", (e) => e.key === "Escape" && setNav(false));
document.addEventListener("click", (e) => {
  if (header.classList.contains("nav-open") && !header.contains(e.target)) setNav(false);
});
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

/* Menu aktif berdasarkan section yang terlihat (halaman utama) */
const sections = $$("main section[id]");
const navAnchors = $$("#navLinks a[data-nav]");
if (sections.length && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navAnchors.forEach((a) => a.classList.toggle("is-active", a.dataset.nav === en.target.id));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => io.observe(s));
}

/* ---------- Tahun footer ---------- */
$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

/* ---------- Pengaturan toko (realtime) ---------- */
function applySettings(s) {
  state.settings = s;
  $$("[data-store-name]").forEach((el) => (el.textContent = s.storeName));
  $$("[data-store-desc]").forEach((el) => (el.textContent = s.storeDescription));
  const c = s.contactInformation || {};
  const number = normalizeNumber(s.whatsappNumber);
  const setItem = (key, value, href) => {
    $$(`[data-contact="${key}"]`).forEach((el) => {
      el.textContent = value;
      if (href && el.tagName === "A") el.href = href;
      const item = el.closest("[data-contact-item]");
      if (item) item.hidden = !value;
    });
  };
  setItem("email", c.email, c.email ? `mailto:${c.email}` : "");
  setItem("address", c.address);
  setItem("hours", c.hours);
  setItem("whatsapp", number ? "+" + number : "", number ? buildWhatsAppUrl(number) : "");
  $$("[data-wa-link]").forEach((a) => {
    a.href = number ? buildWhatsAppUrl(number, `Halo ${s.storeName}!`) : "#contact";
    a.target = number ? "_blank" : "";
    a.rel = "noopener";
    a.dataset.ready = number ? "1" : "";
  });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-wa-link]");
  if (a && !a.dataset.ready) {
    e.preventDefault();
    toast("Nomor WhatsApp admin belum diatur.", "error");
  }
});
subscribeSettings(applySettings, (err) => console.warn("Pengaturan tidak dapat dimuat", err));

/* ---------- Katalog ---------- */
initCatalog({
  onUpdate(products) {
    const cats = new Set(products.map((p) => p.category)).size;
    const avail = products.filter((p) => p.status === "available").length;
    $$('[data-stat="products"]').forEach((el) => countTo(el, products.length));
    $$('[data-stat="available"]').forEach((el) => countTo(el, avail));
    $$('[data-stat="categories"]').forEach((el) => countTo(el, cats));
  },
});
