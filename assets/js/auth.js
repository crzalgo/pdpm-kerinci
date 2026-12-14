import { supabase } from "./supabase.js";
import { showMessage } from "./common.js";

document.querySelectorAll("[data-password-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.passwordToggle);
    if (!input) return;

    const showPassword = input.type === "password";
    input.type = showPassword ? "text" : "password";
    button.textContent = showPassword ? "Sembunyikan" : "Tampilkan";
    button.setAttribute("aria-label", `${showPassword ? "Sembunyikan" : "Tampilkan"} kata sandi`);
    button.setAttribute("aria-pressed", String(showPassword));
  });
});

const registerForm = document.querySelector("#register-form");
if (registerForm) {
  const password = registerForm.elements.password;
  const confirmPassword = registerForm.elements.confirm_password;

  const validatePasswordMatch = () => {
    const mismatch = confirmPassword.value && password.value !== confirmPassword.value;
    confirmPassword.setCustomValidity(mismatch ? "Kata sandi tidak sama." : "");
  };

  password.addEventListener("input", validatePasswordMatch);
  confirmPassword.addEventListener("input", validatePasswordMatch);

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = registerForm.querySelector("button[type=submit]");
    button.disabled = true;

    const fullName = registerForm.full_name.value.trim();
    const email = registerForm.email.value.trim();
    const password = registerForm.password.value;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });

    button.disabled = false;
    if (error) return showMessage("#form-message", error.message, "error");

    showMessage(
      "#form-message",
      data.session
        ? "Pendaftaran berhasil. Akun Anda menunggu persetujuan admin."
        : "Pendaftaran berhasil. Periksa email untuk konfirmasi jika diminta, lalu tunggu persetujuan admin.",
      "success"
    );
    registerForm.reset();
  });
}

const loginForm = document.querySelector("#login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;

    const email = loginForm.email.value.trim();
    const password = loginForm.password.value;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    button.disabled = false;
    if (error) return showMessage("#form-message", error.message, "error");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("approval_status")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      return showMessage("#form-message", "Profil belum ditemukan. Hubungi administrator.", "error");
    }

    if (profile.approval_status !== "approved") {
      location.href = "./pending.html";
      return;
    }

    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();

    location.href = role?.role === "admin"
      ? "./admin/dashboard.html"
      : "./dashboard.html";
  });
}
