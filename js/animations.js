/**
 * Animasi interaktif: teks per-huruf, per-kata, typewriter, count-up,
 * scroll reveal, progress bar, tilt + spotlight kartu, parallax hero.
 */
import { $, $$ } from "./utils.js";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ---------- Teks per huruf (hero headline) ---------- */
function splitChars(el) {
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  let i = 0;
  [...el.childNodes].forEach((node) => {
    if (node.nodeType !== 3) return;
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) return frag.append(" ");
      const w = document.createElement("span");
      w.className = "w";
      w.setAttribute("aria-hidden", "true");
      [...part].forEach((ch) => {
        const c = document.createElement("span");
        c.className = "char";
        c.style.setProperty("--i", i++);
        c.textContent = ch;
        w.append(c);
      });
      frag.append(w);
    });
    node.replaceWith(frag);
  });
}

/* ---------- Teks per kata (judul section, reveal saat terlihat) ---------- */
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute("aria-label", words.join(" "));
  el.innerHTML = words
    .map((w, i) => `<span class="word" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`)
    .join(" ");
}

/* ---------- Typewriter ---------- */
function typewriter(el) {
  const words = el.dataset.typed.split("|");
  if (reduced) { el.textContent = words[0]; return; }
  let w = 0, c = 0, deleting = false;
  (function tick() {
    const word = words[w];
    c += deleting ? -1 : 1;
    el.textContent = word.slice(0, c);
    let delay = deleting ? 45 : 95;
    if (!deleting && c === word.length) { deleting = true; delay = 1500; }
    else if (deleting && c === 0) { deleting = false; w = (w + 1) % words.length; delay = 400; }
    setTimeout(tick, delay);
  })();
}

/* ---------- Count-up angka ---------- */
export function countTo(el, to, duration = 900) {
  const from = Number(el.textContent) || 0;
  if (reduced || from === to) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / duration);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- Scroll reveal ---------- */
function initReveal() {
  const targets = $$(".reveal, [data-split]");
  if (!("IntersectionObserver" in window) || reduced) {
    targets.forEach((t) => t.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
    }),
    { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
  );
  targets.forEach((t) => io.observe(t));
}

/* ---------- Progress bar scroll ---------- */
function initProgress() {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  document.body.prepend(bar);
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  };
  update();
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
}

/* ---------- Tilt 3D + spotlight pada kartu produk ---------- */
function initCardEffects() {
  const grid = $("#productGrid");
  if (!grid || !finePointer || reduced) return;
  grid.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".product-card:not(.is-skeleton)");
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty("--mx", `${x * 100}%`);
    card.style.setProperty("--my", `${y * 100}%`);
    card.style.setProperty("--ry", `${(x - 0.5) * 8}deg`);
    card.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
  });
  grid.addEventListener("pointerout", (e) => {
    const card = e.target.closest(".product-card");
    if (!card || card.contains(e.relatedTarget)) return;
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

/* ---------- Parallax mouse pada hero ---------- */
function initParallax() {
  const hero = $(".hero");
  const visual = $(".hero-visual");
  if (!hero || !visual || !finePointer || reduced) return;
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    visual.style.setProperty("--px", `${x * -24}px`);
    visual.style.setProperty("--py", `${y * -24}px`);
  });
  hero.addEventListener("pointerleave", () => {
    visual.style.setProperty("--px", "0px");
    visual.style.setProperty("--py", "0px");
  });
}

/* ---------- Efek klik (ripple) pada tombol ---------- */
function initRipple() {
  if (reduced) return;
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".btn-primary, .btn-outline");
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.left = `${e.clientX - r.left}px`;
    dot.style.top = `${e.clientY - r.top}px`;
    btn.append(dot);
    setTimeout(() => dot.remove(), 600);
  });
}

export function initAnimations() {
  $$("[data-chars]").forEach(splitChars);
  if (!reduced) $$("[data-split]").forEach(splitWords);
  $$("[data-typed]").forEach(typewriter);
  initReveal();
  initProgress();
  initCardEffects();
  initParallax();
  initRipple();
}
