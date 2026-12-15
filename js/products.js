import { subscribeProducts } from "./firebase-service.js";
import { openCheckout } from "./whatsapp.js";
import { hydrateIcons, icon } from "./icons.js";
import { $, escapeHtml, formatRupiah, debounce, placeholderImage, installImageFallback, toast } from "./utils.js";

const STATUS_LABEL = { available: "Tersedia", soldout: "Habis" };

function stockHtml(p) {
  if (p.stock === null) return "";
  if (p.status === "soldout") return '<span class="stock-line is-out">Stok: Habis</span>';
  return `<span class="stock-line${p.stock <= 5 ? " is-low" : ""}">Stok: ${p.stock}</span>`;
}

const statusBadge = (status) => `<span class="status status-${status}">${STATUS_LABEL[status]}</span>`;

/**
 * Katalog produk: grid, pencarian, filter kategori, sorting, modal detail.
 * Data selalu realtime dari Firestore.
 */
export function initCatalog({ onUpdate } = {}) {
  const grid = $("#productGrid");
  if (!grid) return;
  const search = $("#searchInput");
  const chips = $("#categoryChips");
  const sortSelect = $("#sortSelect");
  const count = $("#resultCount");
  const stateBox = $("#catalogState");

  let products = [];
  const filters = { q: "", category: "all", sort: "newest" };
  const modal = createModal();

  installImageFallback(grid);
  showSkeleton();

  subscribeProducts(
    (list) => {
      products = list;
      renderChips();
      render();
      modal.refresh(products);
      onUpdate?.(products);
    },
    (err) => {
      console.error(err);
      showState("alert-triangle", "Gagal memuat produk", "Periksa koneksi internet atau konfigurasi Firebase, lalu coba lagi.", true);
      count.textContent = "";
    }
  );

  /* ---------- rendering ---------- */
  function showSkeleton() {
    grid.hidden = false;
    stateBox.hidden = true;
    grid.setAttribute("aria-busy", "true");
    grid.innerHTML = Array.from({ length: 8 }, () => `
      <div class="product-card is-skeleton" aria-hidden="true">
        <div class="product-media"><div class="skeleton skeleton-img"></div></div>
        <div class="product-body">
          <div class="skeleton skeleton-line" style="width:35%"></div>
          <div class="skeleton skeleton-line" style="width:75%;height:18px"></div>
          <div class="skeleton skeleton-line" style="width:50%"></div>
        </div>
      </div>`).join("");
  }

  function showState(iconName, title, text, withRetry = false) {
    grid.hidden = true;
    grid.setAttribute("aria-busy", "false");
    stateBox.hidden = false;
    stateBox.innerHTML = `
      <div class="state-icon">${icon(iconName, 26)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(text)}</p>
      ${withRetry ? '<button class="btn btn-outline" id="retryBtn" type="button">Muat ulang</button>' : ""}`;
    $("#retryBtn")?.addEventListener("click", () => location.reload());
  }

  function renderChips() {
    const cats = [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b));
    if (filters.category !== "all" && !cats.includes(filters.category)) filters.category = "all";
    chips.innerHTML = ["all", ...cats]
      .map((c) => `<button type="button" class="chip${filters.category === c ? " is-active" : ""}" data-category="${escapeHtml(c)}" aria-pressed="${filters.category === c}">${c === "all" ? "Semua" : escapeHtml(c)}</button>`)
      .join("");
  }

  function filtered() {
    const q = filters.q.trim().toLowerCase();
    let list = products.filter((p) => {
      const inCat = filters.category === "all" || p.category === filters.category;
      const inQuery = !q || [p.name, p.category, p.description].some((s) => s.toLowerCase().includes(q));
      return inCat && inQuery;
    });
    const sorters = {
      newest: (a, b) => b.createdAt - a.createdAt,
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
    };
    return list.sort(sorters[filters.sort]);
  }

  function cardHtml(p, i = 0) {
    const img = p.imageUrl || placeholderImage(p.name);
    return `
      <article class="product-card${p.status === "soldout" ? " is-soldout" : ""}" data-id="${escapeHtml(p.id)}" style="--i:${Math.min(i, 11)}">
        <button type="button" class="product-media" data-detail aria-label="Lihat detail ${escapeHtml(p.name)}">
          <img class="product-image" src="${escapeHtml(img)}" alt="${escapeHtml(p.name)}" loading="lazy" width="400" height="400">
          <span class="media-badge">${statusBadge(p.status)}</span>
        </button>
        <div class="product-body">
          ${stockHtml(p)}
          <span class="product-category">${escapeHtml(p.category)}</span>
          <h3 class="product-name">${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml(p.description)}</p>
          <div class="product-foot">
            <span class="price-wrap">${p.variants.length > 1 ? '<small class="price-from">Mulai dari</small>' : ""}<span class="product-price">${formatRupiah(p.price)}</span></span>
            <button type="button" class="btn btn-outline btn-sm" data-detail>Lihat Detail</button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    grid.setAttribute("aria-busy", "false");
    if (!products.length) {
      count.textContent = "0 produk";
      return showState("package", "Belum ada produk", "Produk akan tampil di sini setelah ditambahkan oleh admin.");
    }
    const list = filtered();
    count.textContent = `${list.length} dari ${products.length} produk`;
    if (!list.length) {
      return showState("search", "Produk tidak ditemukan", "Coba kata kunci lain atau ubah filter kategori.");
    }
    stateBox.hidden = true;
    grid.hidden = false;
    grid.innerHTML = list.map((p, i) => cardHtml(p, i)).join("");
  }

  /* ---------- events ---------- */
  search?.addEventListener("input", debounce(() => { filters.q = search.value; render(); }, 180));
  sortSelect?.addEventListener("change", () => { filters.sort = sortSelect.value; render(); });
  chips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    filters.category = btn.dataset.category;
    renderChips();
    render();
  });
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".product-card");
    if (!card || !e.target.closest("[data-detail]")) return;
    const product = products.find((p) => p.id === card.dataset.id);
    if (product) modal.open(product, e.target.closest("button"));
  });
}

/* ------------------------------------------------------------------ */
/* Modal detail produk                                                 */
/* ------------------------------------------------------------------ */
function createModal() {
  const el = document.createElement("div");
  el.className = "modal";
  el.id = "productModal";
  el.hidden = true;
  el.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal-dialog product-dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
      <button type="button" class="modal-close icon-btn" data-close aria-label="Tutup"><span data-icon="x"></span></button>
      <div class="modal-media"><img class="product-image" id="modalImage" alt=""></div>
      <div class="modal-content">
        <span class="stock-line" id="modalStock"></span>
        <span class="product-category" id="modalCategory"></span>
        <h2 id="modalTitle"></h2>
        <div class="modal-price" id="modalPrice"></div>
        <div class="variant-list" id="modalVariants" role="group" aria-label="Pilih varian" hidden></div>
        <div id="modalStatus"></div>
        <p class="modal-desc" id="modalDesc"></p>
        <div class="modal-actions" id="modalActions"></div>
      </div>
    </div>`;
  document.body.appendChild(el);
  hydrateIcons(el);
  installImageFallback(el);

  const dialog = $(".modal-dialog", el);
  let current = null;
  let opener = null;
  let closeTimer;
  let variantId = null; // varian yang sedang dipilih

  const selectedVariant = (p) => p?.variants?.find((v) => v.id === variantId) || null;

  function fill(p) {
    if (p.variants.length) { if (!p.variants.some((v) => v.id === variantId)) variantId = p.variants[0].id; }
    else variantId = null;
    const variant = selectedVariant(p);
    const vBox = $("#modalVariants", el);
    vBox.hidden = !p.variants.length;
    vBox.innerHTML = p.variants
      .map((v) => `<button type="button" class="chip variant-chip${v.id === variantId ? " is-active" : ""}" data-variant="${escapeHtml(v.id)}" aria-pressed="${v.id === variantId}"><span>${escapeHtml(v.name)}</span><small>${formatRupiah(v.price)}</small></button>`)
      .join("");
    const img = $("#modalImage", el);
    const src = p.imageUrl || placeholderImage(p.name);
    if (img.getAttribute("src") !== src) { delete img.dataset.fallback; img.src = src; }
    img.alt = p.name;
    const stockEl = $("#modalStock", el);
    stockEl.hidden = p.stock === null;
    stockEl.className = "stock-line" + (p.status === "soldout" ? " is-out" : p.stock <= 5 ? " is-low" : "");
    stockEl.textContent = p.status === "soldout" ? "Stok: Habis" : `Stok: ${p.stock}`;
    $("#modalCategory", el).textContent = p.category;
    $("#modalTitle", el).textContent = p.name;
    $("#modalPrice", el).textContent = formatRupiah(variant ? variant.price : p.price);
    $("#modalStatus", el).innerHTML = statusBadge(p.status);
    $("#modalDesc", el).textContent = p.description;
    $("#modalActions", el).innerHTML =
      p.status === "available"
        ? `<button type="button" class="btn btn-primary btn-lg" id="buyBtn"><span data-icon="message-circle" data-size="18"></span>Beli Sekarang</button>
           <button type="button" class="btn btn-outline btn-lg" data-close>Close</button>`
        : `<p class="soldout-note">Produk ini sedang habis dan belum bisa dipesan.</p>
           <button type="button" class="btn btn-outline btn-lg" data-close>Close</button>`;
    hydrateIcons(el);
  }

  function open(product, trigger) {
    clearTimeout(closeTimer);
    variantId = null;
    current = product.id;
    opener = trigger;
    fill(product);
    el.hidden = false;
    document.body.classList.add("no-scroll");
    void el.offsetWidth; // reflow agar transisi berjalan
    el.classList.add("is-open");
    dialog.focus();
  }

  function close() {
    if (!current) return;
    current = null;
    el.classList.remove("is-open");
    closeTimer = setTimeout(() => {
      el.hidden = true;
      document.body.classList.remove("no-scroll");
      opener?.focus?.();
    }, 240);
  }

  function refresh(products) {
    if (!current) return;
    const p = products.find((x) => x.id === current);
    if (p) fill(p);
    else { close(); toast("Produk ini sudah tidak tersedia di katalog.", "info"); }
  }

  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) return close();
    const chip = e.target.closest("[data-variant]");
    if (chip) {
      variantId = chip.dataset.variant;
      const p = lastProduct();
      if (p) fill(p);
      return;
    }
    if (e.target.closest("#buyBtn")) {
      const product = lastProduct();
      if (product && !openCheckout(product, selectedVariant(product))) toast("Nomor WhatsApp admin belum diatur.", "error");
    }
  });

  // Produk terbaru selalu dibaca dari DOM data via refresh(); simpan referensi harga/nama terkini.
  let latest = [];
  const originalRefresh = refresh;
  const lastProduct = () => latest.find((p) => p.id === current);

  document.addEventListener("keydown", (e) => {
    if (el.hidden || !current) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const f = [...dialog.querySelectorAll("button:not([disabled])")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  return {
    open(product, trigger) { latest = latest.some((p) => p.id === product.id) ? latest : [...latest, product]; open(product, trigger); },
    refresh(products) { latest = products; originalRefresh(products); },
  };
}
