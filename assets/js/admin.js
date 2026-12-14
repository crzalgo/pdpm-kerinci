import { supabase } from "./supabase.js";
import { showMessage, signOut } from "./common.js";

let allCadres = [];
let orgUnits = [];

const { data: { user } } = await supabase.auth.getUser();
if (!user) {
  location.href = "../login.html";
} else {
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError || role?.role !== "admin") {
    document.querySelector("#admin-content").hidden = true;
    showMessage("#page-message", "Akses khusus admin utama.", "error");
  } else {
    document.querySelector("#logout").addEventListener("click", signOut);
    document.querySelector("#unit-form").addEventListener("submit", addUnit);
    document.querySelector("#cadre-search").addEventListener("input", renderCadres);
    await loadDashboard();
  }
}

async function loadDashboard() {
  await Promise.all([loadRegistrations(), loadCadres(), loadUnits()]);
}

async function loadRegistrations() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,full_name,created_at,approval_status")
    .eq("approval_status", "pending")
    .order("created_at", { ascending: true });

  const list = document.querySelector("#registration-list");
  list.replaceChildren();

  if (error) {
    list.textContent = "Data pendaftaran gagal dimuat.";
    return showMessage("#page-message", error.message, "error");
  }

  document.querySelector("#pending-count").textContent = String(data?.length || 0);

  if (!data?.length) {
    list.textContent = "Belum ada pendaftaran yang menunggu persetujuan.";
    return;
  }

  for (const item of data) {
    const card = document.createElement("article");
    card.className = "request-card";

    const identity = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.full_name || "Nama belum diisi";
    const date = document.createElement("p");
    date.textContent = `Didaftarkan: ${formatDate(item.created_at)}`;
    identity.append(title, date);

    const actions = document.createElement("div");
    actions.className = "request-actions";
    const approve = document.createElement("button");
    approve.type = "button";
    approve.textContent = "Setujui";
    approve.addEventListener("click", () => review(item.id, "approved", approve));

    const reject = document.createElement("button");
    reject.type = "button";
    reject.textContent = "Tolak";
    reject.className = "button-danger";
    reject.addEventListener("click", () => review(item.id, "rejected", reject));
    actions.append(approve, reject);
    card.append(identity, actions);
    list.append(card);
  }
}

async function loadCadres() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,full_name,member_number,org_unit_id,approval_status,profile_completed,created_at")
    .order("created_at", { ascending: false });

  if (error) {
    document.querySelector("#cadre-table-body").innerHTML =
      '<tr><td colspan="5">Data kader gagal dimuat.</td></tr>';
    return showMessage("#page-message", error.message, "error");
  }

  allCadres = data || [];
  document.querySelector("#stat-total").textContent = String(allCadres.length);
  document.querySelector("#stat-approved").textContent =
    String(allCadres.filter((item) => item.approval_status === "approved").length);
  document.querySelector("#stat-pending").textContent =
    String(allCadres.filter((item) => item.approval_status === "pending").length);
  renderCadres();
}

async function loadUnits() {
  const { data, error } = await supabase
    .from("org_units")
    .select("id,name,level_name,is_active")
    .order("name", { ascending: true });

  if (error) {
    document.querySelector("#unit-list").textContent = "Unit organisasi gagal dimuat.";
    return showMessage("#page-message", error.message, "error");
  }

  orgUnits = data || [];
  document.querySelector("#stat-units").textContent = String(orgUnits.filter((unit) => unit.is_active).length);
  renderUnits();
  renderCadres();
}

function renderCadres() {
  const search = document.querySelector("#cadre-search").value.trim().toLowerCase();
  const unitMap = new Map(orgUnits.map((unit) => [unit.id, unit]));
  const rows = allCadres.filter((item) =>
    `${item.full_name || ""} ${item.member_number || ""}`.toLowerCase().includes(search)
  );

  const body = document.querySelector("#cadre-table-body");
  body.replaceChildren();

  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="5">Tidak ada data kader yang sesuai.</td></tr>';
    return;
  }

  for (const item of rows) {
    const unit = unitMap.get(item.org_unit_id);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(item.full_name || "Nama belum diisi")}</strong></td>
      <td>${escapeHtml(item.member_number || "-")}</td>
      <td>${escapeHtml(unit ? `${unit.name} — ${unit.level_name}` : "Belum ditentukan")}</td>
      <td><span class="status status-${item.approval_status}">${statusLabel(item.approval_status)}</span></td>
      <td>${formatDate(item.created_at)}</td>`;
    body.append(row);
  }
}

function renderUnits() {
  const list = document.querySelector("#unit-list");
  list.replaceChildren();

  if (!orgUnits.length) {
    list.textContent = "Belum ada unit organisasi.";
    return;
  }

  for (const unit of orgUnits) {
    const item = document.createElement("div");
    item.className = "unit-item";

    const text = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = unit.name;
    const level = document.createElement("span");
    level.textContent = unit.level_name;
    text.append(title, level);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = unit.is_active ? "unit-toggle active" : "unit-toggle";
    toggle.textContent = unit.is_active ? "Aktif" : "Nonaktif";
    toggle.addEventListener("click", () => toggleUnit(unit));
    item.append(text, toggle);
    list.append(item);
  }
}

async function addUnit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;

  const payload = {
    name: form.elements.name.value.trim(),
    level_name: form.elements.level_name.value.trim()
  };

  const { error } = await supabase.from("org_units").insert(payload);
  button.disabled = false;
  if (error) return showMessage("#page-message", error.message, "error");

  form.reset();
  showMessage("#page-message", "Unit organisasi berhasil ditambahkan.", "success");
  await loadUnits();
}

async function toggleUnit(unit) {
  const { error } = await supabase
    .from("org_units")
    .update({ is_active: !unit.is_active })
    .eq("id", unit.id);

  if (error) return showMessage("#page-message", error.message, "error");
  showMessage("#page-message", "Status unit organisasi berhasil diperbarui.", "success");
  await loadUnits();
}

async function review(userId, decision, button) {
  const label = decision === "approved" ? "menyetujui" : "menolak";
  if (!confirm(`Yakin ingin ${label} pendaftaran ini?`)) return;

  button.disabled = true;
  const { error } = await supabase.rpc("admin_review_registration", {
    target_user_id: userId,
    decision
  });

  if (error) {
    button.disabled = false;
    return showMessage("#page-message", error.message, "error");
  }

  showMessage("#page-message", "Keputusan berhasil disimpan.", "success");
  await loadDashboard();
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(value));
}

function statusLabel(status) {
  return { approved: "Disetujui", pending: "Menunggu", rejected: "Ditolak" }[status] || status;
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}
