/**
 * Background interaktif: jaringan partikel yang bereaksi pada kursor
 * (menjauh + garis penghubung) dan cahaya lembut yang mengikuti mouse.
 * Warna otomatis mengikuti tema. Dimatikan bila "reduce motion".
 */
export function initBackground() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = "bg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");

  let glow = null;
  if (finePointer) {
    glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.prepend(glow);
  }

  const root = document.documentElement;
  let rgb = "0,0,0";
  const readTheme = () => (rgb = root.getAttribute("data-theme") === "dark" ? "255,255,255" : "0,0,0");
  readTheme();
  new MutationObserver(readTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  let w = 0, h = 0, particles = [];
  const mouse = { x: -9999, y: -9999 };
  const glowPos = { x: innerWidth / 2, y: innerHeight / 3 };
  const LINK = 125, MOUSE_R = 160;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.min(finePointer ? 90 : 45, Math.round((w * h) / 17000));
    while (particles.length < target) {
      particles.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, r: Math.random() * 1.4 + 0.8 });
    }
    particles.length = target;
  }
  resize();
  addEventListener("resize", resize);
  addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });

  let raf = 0;
  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      // dorong menjauh dari kursor
      const mdx = p.x - mouse.x, mdy = p.y - mouse.y, md = Math.hypot(mdx, mdy);
      if (md < MOUSE_R && md > 0) {
        const f = (1 - md / MOUSE_R) * 1.6;
        p.x += (mdx / md) * f; p.y += (mdy / md) * f;
      }
      p.x += p.vx; p.y += p.vy;
      if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
      if (p.y < -10) p.y = h + 10; else if (p.y > h + 10) p.y = -10;

      ctx.fillStyle = `rgba(${rgb},0.4)`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < LINK) {
          ctx.strokeStyle = `rgba(${rgb},${(1 - d / LINK) * 0.16})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
      if (md < MOUSE_R * 1.4) {
        ctx.strokeStyle = `rgba(${rgb},${(1 - md / (MOUSE_R * 1.4)) * 0.35})`;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
    }
    if (glow) {
      glowPos.x += (mouse.x - glowPos.x) * 0.08;
      glowPos.y += (mouse.y - glowPos.y) * 0.08;
      if (mouse.x > -999) glow.style.transform = `translate(${glowPos.x}px, ${glowPos.y}px)`;
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
}
