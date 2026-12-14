import { supabase } from "./supabase.js";

export function showMessage(target, message, type = "info") {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return;
  el.textContent = message;
  el.className = `message ${type}`;
  el.hidden = false;
}

export async function requireApprovedUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    location.href = "./login.html";
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("approval_status, full_name, profile_completed")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    showMessage("#page-message", "Profil akun belum tersedia. Hubungi administrator.", "error");
    return null;
  }

  if (profile.approval_status !== "approved") {
    location.href = "./pending.html";
    return null;
  }
  return { user, profile };
}

export async function signOut() {
  await supabase.auth.signOut();
  location.href = location.pathname.includes("/admin/")
    ? "../index.html"
    : "./index.html";
}
