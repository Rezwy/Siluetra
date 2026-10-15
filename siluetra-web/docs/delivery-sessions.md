# Rencana dua sesi

## Sesi 1 — pengamanan beta dan kejelasan produk

- Kode undangan per penguji, sesi bertanda tangan, keluar, pencabutan akses lewat rotasi kode.
- Redis REST untuk kuota lintas instance; produksi ditutup jika penyimpanan kuota gagal.
- Default dua permintaan/menit/penguji, sepuluh/24 jam/penguji, tiga puluh/24 jam secara global.
- Satu permintaan inferensi aktif untuk menyesuaikan kapasitas Modal saat ini.
- ID permintaan, status, durasi total, dan penanda admission; tanpa foto, kode, atau cookie pada log.
- Teks Bahasa Indonesia, klaim ekspor yang sesuai, informasi statis menggantikan tab semu, tautan API semu dihapus.
- Timer tunggu dan pembatalan permintaan yang menjelaskan konsekuensi kuota.

Konfigurasi Redis dan batas pengeluaran pada akun Modal tetap perlu dilakukan pemilik akun. Kode ini tidak mengubah pengaturan tagihan penyedia.

### Hasil verifikasi sesi 1

- Build produksi dan lint lulus; sepuluh pengujian Node lulus.
- Uji HTTP lokal: tanpa sesi 401, origin lain 403, kode salah 401, kode sah menghasilkan sesi, input tidak valid 400, keluar menghapus cookie.
- Server `next start` sementara pada port 3001: tanpa Redis, login dan inferensi menghasilkan 503. Log inferensi mencatat `admitted:false`.
- Permintaan inferensi nyata melalui sesi beta: HTTP 200 dengan PNG luminance yang valid, durasi total 117.015 ms (sekitar 117 detik), ID `4c0f2f98-6628-4755-aa7c-23c3c4160168`.
- Fixture skrip pertama ternyata melebihi batas backend; responsnya 502. Fixture diganti menjadi 512 × 279. Percobaan saat kapasitas tertahan menghasilkan 429 tanpa admission. Keberhasilan terakhir bukan bukti bahwa latensi sudah memadai.
- Browser: kode salah ditolak, kode sah menampilkan akses aktif, unggahan mengaktifkan proses, keluar berhasil, dan formulir baru diperiksa pada layar desktop serta 390 px. Audit aksesibilitas penuh tetap sesi 2.
- Redis nyata belum dikonfigurasi. Pengujian REST menggunakan respons tiruan; atomisitas Lua pada layanan Redis nyata belum diverifikasi. Ikuti README dan ulangi smoke setelah kredensial dipasang.
- Metadata akses dibuat di `.env.local` yang diabaikan Git. Tidak ada perubahan pada shortcut milik pengguna di root proyek.

### Catatan desain

Antarmuka tetap berupa ruang kerja gambar dengan palet putih–iris yang dipilih pengguna. Formulir akses ditempatkan sebelum workspace; spesifikasi ekspor tampil sebagai teks. Token warna dan tipografi yang ada digunakan kembali, dengan indikator animasi hanya saat proses dan dukungan reduced motion yang sudah tersedia. Penilaian internal anti-slop: 3/10; distinctiveness: 7/10. Struktur hero dan tiga kartu masih umum, tetapi perubahan sesi ini memprioritaskan kejelasan akses dan batas produk.

## Sesi 2 — kualitas dan kesiapan rilis

1. Siapkan dataset foto dengan izin penggunaan: rambut, bulu, kaca, benda putih, kain, lubang objek, bayangan, latar ramai.
2. Jalankan benchmark cold/warm dan beban bersamaan; catat median, p95, kegagalan dan estimasi biaya per hasil yang layak.
3. Evaluasi model/resolusi/perangkat keras berdasarkan bukti benchmark. Jangan menjanjikan peningkatan sebelum diukur.
4. Batasi atau optimalkan penyusunan PNG besar agar memori aman; uji ponsel nyata dan foto berorientasi EXIF.
5. Audit keyboard, pembaca layar, kontras, target sentuh, drag-drop dan responsivitas; perbaiki temuan.
6. Verifikasi deployment Next.js produksi, variabel lingkungan, durasi hosting, metadata berbagi, favicon, informasi privasi dan kontak.

Sesi 2 memerlukan foto evaluasi yang representatif dan pilihan hosting produksi. Hasil sesi 1 bukan bukti kualitas model maupun sertifikasi kesiapan publik.

### Hasil pelaksanaan sesi 2

Implementasi dan preview Vercel selesai. Rincian bukti, lisensi lima foto publik, perbandingan runtime, batas ekspor, dan keterbatasan pengujian tersedia di [hasil sesi 2](session-2.md). Runtime ONNX General dipilih berdasarkan benchmark; Lite dan snapshot tidak digunakan. Ekspor nyata 12 MP, 14 tes Node, 7 tes Python, audit axe, lint, instalasi bersih dan build Vercel berhasil.

Peluncuran produksi masih menunggu Redis REST dan variabel server pada Vercel, batas pengeluaran akun, serta smoke test pada deployment yang sudah dikonfigurasi. Email dukungan menunggu pemilik. Pengujian pembaca layar, ponsel fisik dan dataset kualitas lebih luas belum dilakukan; kelengkapan kode tidak menghapus kebutuhan validasi tersebut.
