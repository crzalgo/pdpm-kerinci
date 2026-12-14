import { supabase } from "./supabase.js";
import { requireApprovedUser, signOut, showMessage } from "./common.js";

const context = await requireApprovedUser();
if (context) {
  document.querySelector("#welcome-name").textContent = context.profile.full_name || context.user.email;
  document.querySelector("#user-email").textContent = context.user.email;
  document.querySelector("#logout").addEventListener("click", signOut);

  const { data: role } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.user.id)
    .maybeSingle();
  const adminLink = document.querySelector(".topbar-admin-link");
  if (adminLink) adminLink.hidden = role?.role !== "admin";

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", context.user.id).single();
  const form = document.querySelector("#profile-form");
  const fields = ["full_name","member_number","phone","birth_date","gender","address","education","occupation","org_unit_id","organization_history","training_history"];
  for (const field of fields) {
    if (form.elements[field] && field !== "education") form.elements[field].value = profile?.[field] ?? "";
  }

  const educationSelect = form.elements.education;
  if (profile?.education) {
    const existingEducation = Array.from(educationSelect.options).find(
      (option) => option.value === profile.education
    );
    if (existingEducation) {
      educationSelect.value = profile.education;
    } else {
      const option = document.createElement("option");
      option.value = profile.education;
      option.textContent = `${profile.education} (nilai lama)`;
      educationSelect.append(option);
      educationSelect.value = profile.education;
    }
  }

  const { data: units } = await supabase.from("org_units").select("id,name,level_name").eq("is_active", true).order("name");
  const unitSelect = form.elements.org_unit_id;
  for (const unit of units || []) {
    const option = document.createElement("option");
    option.value = unit.id;
    option.textContent = `${unit.name} — ${unit.level_name || "Unit organisasi"}`;
    unitSelect.append(option);
  }
  unitSelect.value = profile?.org_unit_id || "";

  if (profile?.photo_url) {
    document.querySelector("#profile-photo").src = profile.photo_url;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;

    let photoUrl = profile?.photo_url || null;
    const photo = form.elements.photo.files[0];
    if (photo) {
      if (!["image/jpeg","image/png","image/webp"].includes(photo.type) || photo.size > 3 * 1024 * 1024) {
        button.disabled = false;
        return showMessage("#profile-message", "Foto harus JPG, PNG, atau WebP dengan ukuran maksimal 3 MB.", "error");
      }
      const ext = photo.type.split("/")[1].replace("jpeg","jpg");
      const path = `${context.user.id}/profile-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("profile-photos")
        .upload(path, photo, { upsert: false, contentType: photo.type, cacheControl: "3600" });
      if (uploadError) {
        button.disabled = false;
        return showMessage("#profile-message", uploadError.message, "error");
      }
      const { data: urlData } = supabase.storage.from("profile-photos").getPublicUrl(path);
      photoUrl = urlData.publicUrl;
    }

    const payload = {
      full_name: form.elements.full_name.value.trim(),
      member_number: form.elements.member_number.value.trim() || null,
      phone: form.elements.phone.value.trim() || null,
      birth_date: form.elements.birth_date.value || null,
      gender: form.elements.gender.value || null,
      address: form.elements.address.value.trim() || null,
      education: form.elements.education.value.trim() || null,
      occupation: form.elements.occupation.value.trim() || null,
      org_unit_id: form.elements.org_unit_id.value || null,
      organization_history: form.elements.organization_history.value.trim() || null,
      training_history: form.elements.training_history.value.trim() || null,
      photo_url: photoUrl,
      profile_completed: Boolean(form.elements.full_name.value.trim() && form.elements.address.value.trim())
    };

    const { error } = await supabase.from("profiles").update(payload).eq("id", context.user.id);
    button.disabled = false;
    if (error) return showMessage("#profile-message", error.message, "error");
    showMessage("#profile-message", "Profil berhasil disimpan.", "success");
  });
}
