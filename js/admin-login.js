import { hydrateIcons } from "./icons.js";
import { mode, onAuthChange, login, logout, resolveRole, friendlyError } from "./firebase-service.js";
import { $ } from "./utils.js";

hydrateIcons();

const form = $("#loginForm");
const btn = $("#loginBtn");
const formError = $("#formError");
let busy = false;

if (mode === "demo") $("#configNotice").hidden = false;
if (new URLSearchParams(location.search).has("denied")) $("#deniedNotice").hidden = false;

/** Arahkan sesuai peran. Return peran (null = tidak berhak). */
async function redirectByRole(user) {
  const { role } = await resolveRole(user);
  if (role === "admin") location.replace("dashboard.html");
  else if (role === "reseller") location.replace("../reseller/dashboard.html");
  return role;
}

// Sudah login -> langsung ke dashboard sesuai peran.
onAuthChange(async (user) => {
  if (!user || busy) return;
  try { await redirectByRole(user); } catch (_) { /* tetap di halaman login */ }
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
    const role = await redirectByRole(user);
    if (!role) {
      await logout();
      formError.textContent = "Akun ini tidak terdaftar sebagai admin atau reseller aktif.";
    }
  } catch (err) {
    formError.textContent = friendlyError(err);
  } finally {
    busy = false;
    btn.disabled = false;
    btn.textContent = "Masuk";
  }
});
