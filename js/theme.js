/**
 * Dark / Light mode. Dimuat sebagai script klasik di <head> agar tema
 * diterapkan sebelum halaman tampil (tanpa kedipan). Preferensi disimpan
 * di localStorage dan berlaku di semua halaman (pelanggan & admin).
 */
(function () {
  var KEY = "arsen-theme";
  var root = document.documentElement;

  function read() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var label = theme === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap";
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    });
  }

  // Aktifkan animasi (konten tetap terlihat bila JS gagal / user memilih reduced motion)
  if (!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    root.classList.add("js-anim");
  }

  var saved = read();
  apply(saved === "dark" || saved === "light" ? saved : systemPrefersDark() ? "dark" : "light");

  document.addEventListener("DOMContentLoaded", function () {
    apply(root.getAttribute("data-theme"));
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.classList.add("theme-transition");
        apply(next);
        try {
          localStorage.setItem(KEY, next);
        } catch (e) {}
        window.setTimeout(function () {
          root.classList.remove("theme-transition");
        }, 450);
      });
    });
  });
})();
