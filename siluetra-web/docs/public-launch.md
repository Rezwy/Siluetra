# Peluncuran akun publik Siluetra

Mode publik memakai **Google melalui Supabase Auth** dan mendukung `https://siluetra.vercel.app`. Domain khusus tidak diperlukan untuk alur ini. Tanpa konfigurasi Supabase yang lengkap, mode publik menolak pemrosesan. Mode kode undangan masih tersedia jika `SILUETRA_AUTH_MODE` dikosongkan. Perubahan environment Vercel memerlukan deployment baru.

## 1. Buat proyek Supabase

1. Buka [Supabase Dashboard](https://supabase.com/dashboard), buat organisasi/proyek bernama `Siluetra`. Pilih wilayah dekat backend bila tersedia. Simpan password database secara pribadi; aplikasi ini tidak memerlukannya untuk login.
2. Pada **Authentication → URL Configuration**, isi **Site URL** dengan `https://siluetra.vercel.app`. Tambahkan Redirect URLs yang tepat: `https://siluetra.vercel.app/auth/callback` dan `http://localhost:3000/auth/callback`. Hindari wildcard untuk produksi.
3. Pada **Authentication → Sign In / Providers**, buka **Google**, lalu salin **Callback URL** yang ditampilkan. Bentuknya `https://<project-ref>.supabase.co/auth/v1/callback`; URL ini berbeda dari callback Next.js di atas.
4. Pada pengaturan autentikasi, izinkan pengguna baru mendaftar; nonaktifkan provider Email/password, anonymous sign-ins, dan provider lain yang tidak dipakai. Server Siluetra tetap menolak pengguna yang tidak mempunyai identitas Google dan email terkonfirmasi.

## 2. Konfigurasi Google Cloud

1. Buka [Google Cloud Console](https://console.cloud.google.com/), buat/pilih proyek untuk Siluetra. Masuk ke **Google Auth Platform**, mulai konfigurasi bila diminta.
2. Isi nama aplikasi `Siluetra` dan email dukungan `siluetrasupports@gmail.com`. Pilih **Audience: External** supaya akun Google pengunjung dapat dipakai. Pilih hanya scope `openid`, `userinfo.email`, dan `userinfo.profile`; login ini tidak memerlukan Gmail atau Drive. Branding/logo tambahan dapat mempunyai proses verifikasi tersendiri.
3. Pada **Clients**, buat OAuth client bertipe **Web application**. Untuk uji lokal, tambahkan origin `http://localhost:3000`; untuk situs publik tambahkan `https://siluetra.vercel.app`. Gunakan klien/proyek pengujian terpisah saat menyiapkan produksi, dan jangan bawa origin lokal ke klien produksi.
4. Isi **Authorized redirect URIs** dengan **Callback URL Supabase** dari langkah sebelumnya, bukan URL `/auth/callback` milik Next.js.
5. Simpan Client ID dan Client Secret ke pengaturan provider Google di Supabase, aktifkan provider, lalu Save. Jangan menaruh Google Client Secret di environment `NEXT_PUBLIC_*` atau Git. Pertahankan pemeriksaan nonce dan keharusan email sesuai bawaan penyedia.
6. Setelah uji akun berhasil, atur Audience/publishing status **In production** untuk peluncuran publik. Google tidak mewajibkan verifikasi scope jika hanya menggunakan scope nonsensitif; nama/logo dan aturan organisasi Google Workspace dapat tetap membatasi tampilan atau akses. Ikuti pesan yang benar-benar ditampilkan konsol.

## 3. Konfigurasi lokal dan Vercel

Di Supabase, ambil **Project URL** dan **Publishable key** (`sb_publishable_...`) pada halaman Connect/API keys proyek. Kode ini sengaja tidak menerima secret key atau service-role key sebagai penggantinya.

Tambahkan ke `siluetra-web/.env.local` untuk uji lokal, dan ke **Vercel → Siluetra → Settings → Environment Variables → Production** saat siap dirilis:

```env
SILUETRA_AUTH_MODE=public
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Set `SILUETRA_SITE_URL=https://siluetra.vercel.app` di Vercel. Pertahankan kedua variabel Redis dan tiga variabel Modal. Restart server lokal setelah mengubah `.env.local`. Commit/push kode terbaru sebelum redeploy Vercel. Jangan mengirim kunci rahasia lewat chat.

Clerk sudah dilepas dari dependensi dan kode. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` dan `CLERK_SECRET_KEY` boleh dihapus dari lokal/Vercel setelah integrasi baru siap. Akun uji Clerk tidak dimigrasikan; login Google pertama membuat akun Supabase. Kuota global Redis yang sudah berjalan tetap dipakai, sedangkan kuota akun memakai ID Supabase baru.

## 4. Uji alur lengkap

Uji login Google, proses, unduh, keluar, lalu pastikan pemrosesan terkunci. Batalkan izin Google dan pastikan kegagalan kembali ke halaman Siluetra dengan pesan yang jelas. Uji akun yang sama di browser lain: kuotanya harus sama. Uji akun berbeda: kuota per akun harus terpisah, tetapi batas global tetap bersama.

Sesi OAuth memakai PKCE dan cookie HttpOnly + SameSite=Lax (Secure pada produksi). Callback selalu kembali ke halaman Siluetra; parameter `next` dan header forwarding tidak menentukan tujuan redirect. Token diverifikasi di server melalui Supabase `getUser()` sebelum penghitungan kuota. Tidak ada SDK autentikasi browser yang dapat mempercayai profil dari penyimpanan lokal.

Semua permintaan pemrosesan tetap melewati validasi asal, verifikasi akun Google, Redis, batas 2 per menit per akun, 10 per 24 jam per akun dan 30 per 24 jam global. Hanya satu inferensi bersamaan; permintaan berikutnya menerima 429 dan instruksi mencoba lagi. Jendela 24 jam dimulai dari permintaan pertama yang diterima, bukan tengah malam. Akun Google tetap dapat disalahgunakan atau dimiliki lebih dari satu oleh seseorang; kuota global dan batas biaya Modal tetap diperlukan.

## 5. Ukur sebelum menaikkan batas

Log Next.js berisi event `siluetra_request` dengan status, durasi, `outcome`, mode dan ID permintaan acak. Tidak ada email, ID akun, kode, cookie atau gambar dalam event itu. Ekspor log Vercel sebagai JSONL, lalu jalankan `node scripts/report-requests.mjs path/to/logs.jsonl`. Laporan memberi jumlah permintaan yang benar-benar meminta komputasi, persentase sukses dari permintaan yang diterima, persentase sibuk, p50/p95 durasi serta jumlah tiap hasil. Beberapa eksportir log membungkus event di field `message`; skrip menerima kedua bentuk. Simpan snapshot laporan per hari.

Catat secara terpisah angka **pemakaian dan biaya aktual** dari dashboard Modal, Redis, Vercel dan Supabase. Durasi request HTTP tidak sama dengan detik komputasi tertagih. Ambil setidaknya beberapa hari penggunaan akun publik, termasuk jam sibuk, sebelum mengubah kapasitas. Lihat tren, bukan satu permintaan berhasil.

## 6. Aturan keputusan kapasitas

Pertahankan kapasitas awal satu inferensi dan 30 percobaan global per 24 jam selama peluncuran kecil. Bila banyak permintaan mendapat `busy` saat batas biaya Modal masih aman, pertimbangkan antrean pekerjaan atau menaikkan `max_containers` Modal **bersamaan** dengan perubahan admission Redis; menaikkan container saja tidak membantu karena lease sekarang membatasi satu inferensi. Bila permintaan ditolak oleh `quota_limited` sementara biaya per proses terukur dan anggaran aman, naikkan `SILUETRA_GLOBAL_DAILY_LIMIT` secara bertahap lalu redeploy. Jangan menaikkan batas hanya karena kuota Redis masih longgar.

Gunakan angka aktual untuk menetapkan target waktu tunggu, tingkat kegagalan yang diterima dan batas pengeluaran. Catat nilai sebelum/sesudah setiap kenaikan agar perubahan bisa dibalik jika gagal. Tes SDK memakai respons tiruan; login Google nyata belum teruji sampai proyek Supabase dan klien Google dikonfigurasi oleh pemilik.

Referensi: [Supabase Google OAuth](https://supabase.com/docs/guides/auth/social-login/auth-google), [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [Server-side Auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [Google app audience](https://support.google.com/cloud/answer/15549945), [Google verification](https://support.google.com/cloud/answer/13463073).
