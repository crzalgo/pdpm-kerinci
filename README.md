# Sistem Pendataan Kader Organisasi — Starter

Starter project berbasis HTML, CSS, JavaScript, Supabase, GitHub, dan Cloudflare Pages.

## Isi versi awal
- Registrasi akun dengan status `pending`
- Login Supabase Auth
- Akun pending diarahkan ke halaman menunggu persetujuan
- Admin utama menyetujui/menolak pendaftaran melalui RPC database
- Profil kader dan unggah foto ke Supabase Storage
- Struktur organisasi dinamis melalui tabel `org_units`
- RLS untuk membatasi akses data

## 1. Siapkan Supabase
1. Buat project di Supabase.
2. Buka SQL Editor dan jalankan `database/schema.sql`.
3. Buka Project Settings > API. Salin **Project URL** dan **anon/public key**.
4. Isi kedua nilai itu pada `assets/js/config.js`.
5. Jangan pernah memasukkan `service_role` key ke file frontend.

## 2. Buat akun admin utama pertama
1. Daftarkan akun melalui halaman `register.html`.
2. Konfirmasi email jika fitur email confirmation aktif.
3. Di Supabase > Authentication > Users, salin UUID akun tersebut.
4. Jalankan SQL berikut di SQL Editor, ganti UUID:
   ```sql
   insert into public.user_roles (user_id, role)
   values ('UUID-AKUN-ADMIN', 'admin')
   on conflict (user_id) do update set role = 'admin';
   ```
5. Login kembali sebagai admin. Menu admin akan muncul.

Admin utama adalah satu-satunya pihak yang dapat menyetujui pendaftaran pada rancangan awal ini.

## 3. Jalankan lokal
Karena menggunakan modul JavaScript, jalankan melalui server lokal (misalnya ekstensi Live Server di VS Code), bukan membuka file HTML langsung.

## 4. Deploy Cloudflare Pages
1. Push seluruh folder project ke GitHub.
2. Cloudflare Dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Pilih repository.
4. Framework preset: None.
5. Build command: kosongkan.
6. Build output directory: `/` (atau folder root project).
7. Deploy.

## 5. Konfigurasi Supabase Auth
Di Authentication > URL Configuration:
- Site URL: domain Cloudflare Pages Anda.
- Tambahkan URL halaman login/redirect yang dipakai pada Redirect URLs, misalnya:
  `https://NAMA-PROJECT.pages.dev/**`

## Catatan keamanan dan privasi
- `anon` key memang boleh berada di frontend; RLS wajib aktif.
- Jangan menaruh password, service role key, atau rahasia server di GitHub.
- Starter ini menyimpan nomor anggota organisasi, bukan nomor identitas nasional. Hindari mengumpulkan NIK atau data sensitif lain kecuali benar-benar diperlukan, memiliki dasar yang sah, dan perlindungannya memadai.
- Sebelum dipakai untuk data kader sungguhan, lakukan pengujian RLS, kebijakan privasi, backup, dan prosedur penghapusan data.
- Email confirmation Supabase dapat membuat sesi belum aktif sampai email dikonfirmasi. Pengguna tetap harus berstatus `approved` agar dapat mengakses dashboard.
"# pdpm-kerinci" 
