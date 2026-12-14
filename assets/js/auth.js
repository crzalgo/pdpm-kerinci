import { supabase } from "./supabase.js";
import { showMessage } from "./common.js";

const registerForm = document.querySelector("#register-form");
if (registerForm) {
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
    location.href = "./dashboard.html";
  });
}
