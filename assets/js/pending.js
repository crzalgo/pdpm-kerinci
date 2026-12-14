import { supabase } from "./supabase.js";

const { data: { user } } = await supabase.auth.getUser();
if (!user) location.href = "./login.html";
else {
  const { data: profile } = await supabase.from("profiles").select("approval_status").eq("id", user.id).single();
  if (profile?.approval_status === "approved") {
    const { data: role } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    location.href = role?.role === "admin"
      ? "./admin/dashboard.html"
      : "./dashboard.html";
  }
  if (profile?.approval_status === "rejected") {
    document.querySelector("#pending-copy").textContent = "Pendaftaran Anda belum disetujui. Silakan hubungi administrator organisasi.";
  }
}
document.querySelector("#logout")?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  location.href = "./login.html";
});
