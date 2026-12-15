/**
 * Navigasi bawah (mobile) dengan indikator putih yang:
 *  - ikut bergeser halus saat tab diklik, dan
 *  - bisa DIGESER (drag) kiri/kanan; saat dilepas baru pindah halaman ke tab terdekat.
 */
export function initBottomNav() {
  const nav = document.querySelector(".bottom-nav");
  if (!nav) return;
  const links = [...nav.querySelectorAll("a")];
  links.forEach((a) => a.setAttribute("draggable", "false"));

  const pill = document.createElement("span");
  pill.className = "nav-pill";
  pill.setAttribute("aria-hidden", "true");
  nav.prepend(pill);
  nav.classList.add("has-pill");

  let dragging = false;
  const activeLink = () => links.find((a) => a.classList.contains("is-active")) || links[0];
  const place = (link) => {
    if (!nav.offsetWidth) return; // nav tersembunyi (desktop)
    pill.style.setProperty("--x", link.offsetLeft + "px");
    pill.style.setProperty("--w", link.offsetWidth + "px");
  };
  const sync = () => { if (!dragging) place(activeLink()); };

  // Posisi awal tanpa animasi
  nav.classList.add("is-init");
  sync();
  requestAnimationFrame(() => requestAnimationFrame(() => nav.classList.remove("is-init")));

  const mo = new MutationObserver(sync);
  links.forEach((a) => mo.observe(a, { attributes: true, attributeFilter: ["class"] }));
  window.addEventListener("resize", () => { nav.classList.add("is-init"); sync(); requestAnimationFrame(() => nav.classList.remove("is-init")); });

  /* ---------- Drag / geser ---------- */
  let pid = null, startX = 0, suppressClick = false;
  const nearest = (x) => links.reduce((best, a) => (Math.abs(a.offsetLeft - x) < Math.abs(best.offsetLeft - x) ? a : best));

  nav.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pid = e.pointerId;
    startX = e.clientX;
    suppressClick = false;
  });

  nav.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pid) return;
    if (!dragging) {
      if (Math.abs(e.clientX - startX) < 8) return; // di bawah ambang = klik biasa
      dragging = true;
      nav.classList.add("is-dragging");
      try { nav.setPointerCapture(pid); } catch (_) { /* abaikan */ }
    }
    const rect = nav.getBoundingClientRect();
    const w = links[0].offsetWidth;
    const min = links[0].offsetLeft;
    const max = links[links.length - 1].offsetLeft;
    const x = Math.max(min, Math.min(max, e.clientX - rect.left - w / 2));
    pill.style.setProperty("--x", x + "px");
    pill.style.setProperty("--w", w + "px");
    const target = nearest(x);
    links.forEach((a) => a.classList.toggle("is-preview", a === target));
  });

  const finish = (e, cancelled) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    const target = cancelled ? activeLink() : links.find((a) => a.classList.contains("is-preview")) || activeLink();
    links.forEach((a) => a.classList.remove("is-preview"));
    nav.classList.remove("is-dragging");
    place(target); // snap dengan animasi
    if (target !== activeLink()) location.hash = new URL(target.href, location.href).hash; // pindah halaman setelah dilepas
  };
  nav.addEventListener("pointerup", (e) => finish(e, false));
  nav.addEventListener("pointercancel", (e) => finish(e, true));

  // Cegah klik "hantu" setelah drag
  nav.addEventListener("click", (e) => {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);
}
