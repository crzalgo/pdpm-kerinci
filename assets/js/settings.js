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
    document.querySelector("#unit-cancel").addEventListener("click", resetUnitForm);
    document.querySelector("#unit-form-toggle").addEventListener("click", toggleUnitForm);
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

    const actions = document.createElement("div");
    actions.className = "unit-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "unit-action";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startEditUnit(unit));

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = unit.is_active ? "unit-toggle active" : "unit-toggle";
    toggle.textContent = unit.is_active ? "Aktif" : "Nonaktif";
    toggle.addEventListener("click", () => toggleUnit(unit));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "unit-action unit-action-danger";
    remove.textContent = "Hapus";
    remove.addEventListener("click", () => deleteUnit(unit));
    actions.append(edit, toggle, remove);
    item.append(text, actions);
    list.append(item);
  }
}

async function addUnit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;

  const unitId = form.elements.id.value;
  const payload = {
    name: form.elements.name.value.trim(),
    level_name: form.elements.level_name.value.trim()
  };

  const { error } = unitId
    ? await supabase.from("org_units").update(payload).eq("id", unitId)
    : await supabase.from("org_units").insert(payload);

  button.disabled = false;
  if (error) return showMessage("#page-message", error.message, "error");

  resetUnitForm();
  closeUnitForm();
  showMessage(
    "#page-message",
    unitId ? "Unit organisasi berhasil diperbarui." : "Unit organisasi berhasil ditambahkan.",
    "success"
  );
  await loadUnits();
}

function startEditUnit(unit) {
  const form = document.querySelector("#unit-form");
  openUnitForm();
  form.elements.id.value = unit.id;
  form.elements.name.value = unit.name;
  form.elements.level_name.value = unit.level_name;
  document.querySelector("#unit-submit").textContent = "Simpan perubahan";
  document.querySelector("#unit-cancel").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
  form.elements.name.focus();
}

function resetUnitForm() {
  const form = document.querySelector("#unit-form");
  form.reset();
  form.elements.id.value = "";
  document.querySelector("#unit-submit").textContent = "Tambah unit";
  document.querySelector("#unit-cancel").hidden = true;
}

function toggleUnitForm() {
  const body = document.querySelector("#unit-form-body");
  if (body.hidden) openUnitForm();
  else closeUnitForm();
}

function openUnitForm() {
  const body = document.querySelector("#unit-form-body");
  const toggle = document.querySelector("#unit-form-toggle");
  body.hidden = false;
  toggle.textContent = "Tutup form";
  toggle.setAttribute("aria-expanded", "true");
}

function closeUnitForm() {
  const body = document.querySelector("#unit-form-body");
  const toggle = document.querySelector("#unit-form-toggle");
  body.hidden = true;
  toggle.textContent = "Buka form";
  toggle.setAttribute("aria-expanded", "false");
  resetUnitForm();
}

async function deleteUnit(unit) {
  if (!confirm(`Yakin ingin menghapus unit "${unit.name}"?`)) return;

  const { count, error: countError } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("org_unit_id", unit.id);

  if (countError) return showMessage("#page-message", countError.message, "error");
  if ((count || 0) > 0) {
    return showMessage(
      "#page-message",
      "Unit tidak dapat dihapus karena masih digunakan oleh data kader. Nonaktifkan unit atau pindahkan kader terlebih dahulu.",
      "error"
    );
  }

  const { error } = await supabase
    .from("org_units")
    .delete()
    .eq("id", unit.id);

  if (error) return showMessage("#page-message", error.message, "error");
  showMessage("#page-message", "Unit organisasi berhasil dihapus.", "success");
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
