-- SISTEM PENDATAAN KADER ORGANISASI
-- Jalankan di Supabase SQL Editor pada project baru.

create extension if not exists pgcrypto;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','member')) default 'member',
  created_at timestamptz not null default now()
);

create table if not exists public.org_units (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.org_units(id) on delete set null,
  level_name text not null,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  member_number text unique, -- Nomor Baku Muhammadiyah (NBM), opsional
  phone text,
  birth_date date,
  gender text,
  address text,
  education text,
  occupation text,
  org_unit_id uuid references public.org_units(id) on delete set null,
  organization_history text,
  training_history text,
  photo_url text,
  approval_status text not null default 'pending'
    check (approval_status in ('pending','approved','rejected')),
  profile_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_approval_status_idx on public.profiles(approval_status);
create index if not exists profiles_org_unit_id_idx on public.profiles(org_unit_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Otomatis buat profil pending saat akun Auth dibuat.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, approval_status)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',''), 'pending')
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'member')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Fungsi pemeriksaan role dipanggil oleh policy RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Satu-satunya pintu perubahan status pendaftaran oleh admin.
create or replace function public.admin_review_registration(
  target_user_id uuid,
  decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak: hanya admin utama.';
  end if;

  if decision not in ('approved','rejected') then
    raise exception 'Keputusan tidak valid.';
  end if;

  update public.profiles
  set approval_status = decision
  where id = target_user_id and approval_status = 'pending';

  if not found then
    raise exception 'Pendaftaran tidak ditemukan atau sudah diproses.';
  end if;
end;
$$;

revoke all on function public.admin_review_registration(uuid,text) from public;
grant execute on function public.admin_review_registration(uuid,text) to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.org_units enable row level security;

-- Supabase memerlukan hak SELECT pada tabel sekaligus policy RLS.
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, update, delete on public.org_units to authenticated;

-- Pengguna hanya dapat membaca profilnya sendiri; admin dapat membaca semua.
drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or public.is_admin());

-- Pengguna boleh memperbarui kolom profil miliknya; status persetujuan tidak diberikan.
revoke update on public.profiles from authenticated;
grant update (
  full_name, member_number, phone, birth_date, gender, address,
  education, occupation, org_unit_id, organization_history,
  training_history, photo_url, profile_completed
) on public.profiles to authenticated;

drop policy if exists "profile update own approved" on public.profiles;
create policy "profile update own approved" on public.profiles
for update to authenticated
using (id = (select auth.uid()) and approval_status = 'approved')
with check (id = (select auth.uid()) and approval_status = 'approved');

-- Admin dapat memperbarui data profil, tetapi status approval tetap melalui RPC.
grant update (
  full_name, member_number, phone, birth_date, gender, address,
  education, occupation, org_unit_id, organization_history,
  training_history, photo_url, profile_completed
) on public.profiles to authenticated;

drop policy if exists "admin update profiles" on public.profiles;
create policy "admin update profiles" on public.profiles
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

-- User tidak dapat melihat atau mengubah role sendiri.
drop policy if exists "user roles read self or admin" on public.user_roles;
create policy "user roles read self or admin" on public.user_roles
for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());

-- Struktur organisasi dapat dibaca pengguna yang sudah login.
drop policy if exists "authenticated read active org units" on public.org_units;
create policy "authenticated read active org units" on public.org_units
for select to authenticated
using (is_active = true or public.is_admin());

-- Pengelolaan struktur hanya admin.
drop policy if exists "admin manage org units" on public.org_units;
create policy "admin manage org units" on public.org_units
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Storage foto profil. Bucket publik hanya untuk URL gambar; upload dibatasi ke folder UUID pemilik.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos','profile-photos',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "user upload own profile photo" on storage.objects;
create policy "user upload own profile photo" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "user update own profile photo" on storage.objects;
create policy "user update own profile photo" on storage.objects
for update to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "user delete own profile photo" on storage.objects;
create policy "user delete own profile photo" on storage.objects
for delete to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Foto dapat dilihat publik karena bucket public. Jangan unggah dokumen identitas ke bucket ini.
