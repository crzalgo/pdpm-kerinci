import { supabase } from "./supabase.js";
import { showMessage, signOut } from "./common.js";

const sidebarToggle = document.querySelector("#sidebar-toggle");
const sidebarOverlay = document.querySelector("#sidebar-overlay");
sidebarToggle?.addEventListener("click", () => {
  const open = document.body.classList.toggle("sidebar-open");
  sidebarToggle.setAttribute("aria-expanded", String(open));
  sidebarToggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
});
sidebarOverlay?.addEventListener("click", () => {
  document.body.classList.remove("sidebar-open");
  sidebarToggle?.setAttribute("aria-expanded", "false");
});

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
    document.querySelector("#settings-content").hidden = true;
    showMessage("#page-message", "Akses khusus admin utama.", "error");
  } else {
    document.querySelector("#logout").addEventListener("click", signOut);
    document.querySelector("#unit-form").addEventListener("submit", addUnit);
    await loadUnits();
  }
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

  renderUnits(data || []);
}

function renderUnits(units) {
  const list = document.querySelector("#unit-list");
  document.querySelector("#unit-count").textContent = String(units.length);
  list.replaceChildren();

  if (!units.length) {
    list.textContent = "Belum ada unit organisasi.";
    return;
  }

  for (const unit of units) {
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

  const { error } = await supabase.from("org_units").insert({
    name: form.elements.name.value.trim(),
    level_name: form.elements.level_name.value.trim()
  });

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
