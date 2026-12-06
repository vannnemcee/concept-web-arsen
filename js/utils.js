import { icon } from "./icons.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function formatRupiah(value) {
  return "Rp " + new Intl.NumberFormat("id-ID").format(Number(value) || 0);
}

export function debounce(fn, wait = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/** Placeholder persegi (1:1) berisi inisial produk — tanpa file eksternal. */
export function placeholderImage(name = "") {
  const letter = escapeHtml((name.trim().charAt(0) || "A").toUpperCase());
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<rect width="400" height="400" fill="#d9d9d9"/>` +
    `<text x="200" y="200" text-anchor="middle" dominant-baseline="central" font-family="Inter,Arial,sans-serif" font-size="160" font-weight="700" fill="#111">${letter}</text></svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

/** Fallback gambar rusak -> placeholder. Pasang di container (event capture). */
export function installImageFallback(container) {
  container.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img.tagName === "IMG" && !img.dataset.fallback) {
        img.dataset.fallback = "1";
        img.src = placeholderImage(img.alt);
      }
    },
    true
  );
}

/* ---------- Toast ---------- */
let toastHost;
export function toast(message, type = "info", duration = 3800) {
  if (!toastHost) {
    toastHost = document.createElement("div");
    toastHost.className = "toast-host";
    toastHost.setAttribute("role", "status");
    toastHost.setAttribute("aria-live", "polite");
    document.body.appendChild(toastHost);
  }
  const iconName = type === "success" ? "check-circle" : type === "error" ? "x-circle" : "info";
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.innerHTML = `${icon(iconName, 18)}<span>${escapeHtml(message)}</span>`;
  toastHost.appendChild(el);
  requestAnimationFrame(() => el.classList.add("is-visible"));
  setTimeout(() => {
    el.classList.remove("is-visible");
    setTimeout(() => el.remove(), 300);
  }, duration);
}

/* ---------- Confirm dialog ---------- */
export function confirmDialog({ title = "Konfirmasi", message = "", confirmText = "Ya, lanjutkan", cancelText = "Batal", danger = false } = {}) {
  return new Promise((resolve) => {
    const previouslyFocused = document.activeElement;
    const wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-dialog confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cfTitle" aria-describedby="cfMsg" tabindex="-1">
        <div class="confirm-body">
          <h2 id="cfTitle">${escapeHtml(title)}</h2>
          <p id="cfMsg">${escapeHtml(message)}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-outline" data-act="cancel">${escapeHtml(cancelText)}</button>
            <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-act="ok">${escapeHtml(confirmText)}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => wrap.classList.add("is-open"));
    const dialog = wrap.querySelector(".modal-dialog");
    wrap.querySelector('[data-act="cancel"]').focus();

    const finish = (result) => {
      document.removeEventListener("keydown", onKey);
      wrap.classList.remove("is-open");
      setTimeout(() => {
        wrap.remove();
        if (!document.querySelector(".modal.is-open")) document.body.classList.remove("no-scroll");
        previouslyFocused?.focus?.();
      }, 220);
      resolve(result);
    };
    const onKey = (e) => {
      if (e.key === "Escape") finish(false);
      if (e.key === "Tab") {
        const f = [...dialog.querySelectorAll("button")];
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    wrap.addEventListener("click", (e) => {
      if (e.target.closest('[data-act="ok"]')) finish(true);
      else if (e.target.closest('[data-act="cancel"]') || e.target.classList.contains("modal-backdrop")) finish(false);
    });
  });
}
