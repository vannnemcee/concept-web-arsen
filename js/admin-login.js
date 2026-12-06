import { hydrateIcons } from "./icons.js";
import { mode, onAuthChange, login, logout, checkAdmin, friendlyError } from "./firebase-service.js";
import { $ } from "./utils.js";

hydrateIcons();

const form = $("#loginForm");
const btn = $("#loginBtn");
const formError = $("#formError");
let busy = false;

if (mode === "demo") {
  $("#configNotice").hidden = false;
  form.querySelectorAll("input, button").forEach((el) => (el.disabled = true));
}
if (new URLSearchParams(location.search).has("denied")) $("#deniedNotice").hidden = false;

// Sudah login sebagai admin -> langsung ke dashboard.
onAuthChange(async (user) => {
  if (!user || busy) return;
  try {
    if (await checkAdmin(user)) location.replace("dashboard.html");
  } catch (_) { /* biarkan di halaman login */ }
});

function setError(id, message) {
  $(`#${id}Error`).textContent = message || "";
  $(`#${id}`).classList.toggle("is-invalid", !!message);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.textContent = "";
  const email = $("#email").value.trim();
  const password = $("#password").value;
  setError("email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Masukkan email yang valid.");
  setError("password", password.length >= 6 ? "" : "Password minimal 6 karakter.");
  if (form.querySelector(".is-invalid")) return;

  busy = true;
  btn.disabled = true;
  btn.textContent = "Memeriksa…";
  try {
    const user = await login(email, password);
    if (!(await checkAdmin(user))) {
      await logout();
      formError.textContent = "Akun ini tidak memiliki hak akses admin.";
      return;
    }
    location.replace("dashboard.html");
  } catch (err) {
    formError.textContent = friendlyError(err);
  } finally {
    busy = false;
    btn.disabled = false;
    btn.textContent = "Masuk";
  }
});
