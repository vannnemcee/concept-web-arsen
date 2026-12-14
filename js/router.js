/**
 * Router sisi-klien berbasis hash: pindah "halaman" tanpa memuat file HTML baru.
 *   #home | #contact        -> halaman Home (contact = scroll ke section)
 *   #about                     -> halaman About (profil pembuat)
 *   #products                  -> halaman Katalog Produk
 */
import { $$ } from "./utils.js";

const ROUTES = { home: "home", about: "about", contact: "home", products: "products" };
const TITLES = {
  home: "Arsen Store — Premium Digital Experience",
  about: "Tentang Kami — Arsen Store",
  products: "Semua Produk — Arsen Store",
};
let currentView = null;

const parseRoute = () => {
  const key = location.hash.replace(/^#\/?/, "");
  return ROUTES[key] ? key : "home";
};

function render() {
  const key = parseRoute();
  const view = ROUTES[key];
  const changed = view !== currentView;

  $$("[data-view]").forEach((page) => {
    const show = page.dataset.view === view;
    page.hidden = !show;
    if (show && changed) {
      page.classList.remove("view-enter");
      void page.offsetWidth; // restart animasi transisi halaman
      page.classList.add("view-enter");
    }
  });
  currentView = view;
  document.title = TITLES[view];
  $$("a[data-nav]").forEach((a) => a.classList.toggle("is-active", a.dataset.nav === key));
  document.dispatchEvent(new CustomEvent("route:change", { detail: { key, view } }));

  requestAnimationFrame(() => {
    if (key === "contact") {
      document.getElementById(key)?.scrollIntoView({ behavior: changed ? "instant" : "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: changed ? "instant" : "smooth" });
    }
  });
}

export function initRouter() {
  window.addEventListener("hashchange", render);
  render();
}
