import { supabase } from "./supabase.js";
import { showMessage, signOut } from "./common.js";

const { data: { user } } = await supabase.auth.getUser();
if (!user) location.href = "../login.html";
else {
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role !== "admin") {
    document.querySelector("#admin-content").hidden = true;
    showMessage("#page-message", "Akses khusus admin utama.", "error");
  } else {
    document.querySelector("#logout").addEventListener("click", signOut);
    await loadRegistrations();
  }
}

async function loadRegistrations() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,full_name,created_at,approval_status")
    .eq("approval_status", "pending")
    .order("created_at", { ascending: true });

  const list = document.querySelector("#registration-list");
  list.replaceChildren();
  if (error) return showMessage("#page-message", error.message, "error");
  if (!data?.length) {
    list.textContent = "Belum ada pendaftaran yang menunggu persetujuan.";
    return;
  }

  for (const item of data) {
    const card = document.createElement("article");
    card.className = "request-card";
    const title = document.createElement("strong");
    title.textContent = item.full_name || "Nama belum diisi";
    const date = document.createElement("p");
    date.textContent = `Didaftarkan: ${new Date(item.created_at).toLocaleString("id-ID")}`;
    const approve = document.createElement("button");
    approve.textContent = "Setujui";
    const reject = document.createElement("button");
    reject.textContent = "Tolak";
    reject.className = "button button-danger";
    approve.addEventListener("click", () => review(item.id, "approved"));
    reject.addEventListener("click", () => review(item.id, "rejected"));
    card.append(title, date, approve, reject);
    list.append(card);
  }
}

async function review(userId, decision) {
  const label = decision === "approved" ? "menyetujui" : "menolak";
  if (!confirm(`Yakin ingin ${label} pendaftaran ini?`)) return;
  const { error } = await supabase.rpc("admin_review_registration", {
    target_user_id: userId,
    decision
  });
  if (error) return showMessage("#page-message", error.message, "error");
  showMessage("#page-message", "Keputusan berhasil disimpan.", "success");
  await loadRegistrations();
}
