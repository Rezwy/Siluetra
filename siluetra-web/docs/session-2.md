# Sesi 2 — hasil dan batas verifikasi

## Keputusan runtime

Model tetap **BiRefNet General** dengan CPU 4 core, memori 16 GiB, maksimum satu container dan scale-to-zero. Runtime melayani mask melalui ONNX Runtime langsung, tanpa mengimpor dependensi matting/JIT rembg yang tidak diperlukan oleh endpoint ini. Preprocessing dan postprocessing mengacu pada rembg 2.0.85, dengan lisensi MIT disertakan dalam `backend/third_party/`.

Perbandingan mask pada empat foto baseline menghasilkan selisih alfa maksimum **0**. Foto gelas dibandingkan dengan run rembg berikutnya karena belum ada dalam run baseline pertama: delapan dari 786.432 piksel berbeda sebesar satu tingkat alfa dari 255. Ini menguji kesetaraan numerik pada sampel, bukan bukti kesetaraan untuk seluruh gambar yang mungkin ada. Data ada di `evaluation/results/lean/reference-equivalence.json`.

| Konfigurasi | Permintaan pertama pada instance baru | Permintaan berikutnya | Hasil |
|---|---:|---:|---|
| rembg General awal | 85,8 detik | 12,5–12,8 detik | Baseline empat foto |
| Snapshot saat dibuat | 135,0 detik | 12,5–13,0 detik | Tambahan biaya inisialisasi snapshot |
| Percobaan pemulihan snapshot | 82,1 detik | 11,9–12,8 detik | Pemulihan platform gagal dan fallback tanpa snapshot |
| rembg Lite | 88,1 detik | 7,2–7,9 detik | Lebih cepat, kualitas bulu/kaca lebih lemah |
| ONNX General langsung | **22,4 detik** | **11,5–12,0 detik** | Dipilih sebagai runtime akhir |

Data mentah: `evaluation/results/*/measurements.json`. Seluruh run adalah sampel diagnostik kecil. Waktu pertama mencakup startup, antrean platform, jaringan dan inferensi; bukan seluruhnya waktu komputasi yang ditagih. Statistik p95 dari empat/lima sampel tidak mewakili p95 produksi. Perbaikan startup yang diamati tidak menjadi jaminan waktu maksimum.

Snapshot dinonaktifkan setelah log Modal mencatat kegagalan restore filesystem `__modal/identity` dan fallback. Tidak ada peningkatan kapasitas berbayar, GPU, maupun container yang selalu aktif.

## Kualitas yang diperiksa

Lima foto publik beserta sumber, lisensi dan SHA-256 dicatat dalam `evaluation/manifest.json`. Astronaut dari NASA adalah public domain; Chelsea, Coffee dan Camera didokumentasikan CC0 oleh scikit-image; foto gelas dari Met Museum melalui Wikimedia adalah CC0. Gambar hasil serta lembar perbandingan ada pada `evaluation/results/lean/`.

- **Astronaut:** subjek, pakaian dan helm terjaga. Foto 512 px ini belum membuktikan penanganan rambut panjang atau helai sangat tipis pada foto besar.
- **Chelsea:** tepi wajah dan banyak kumis terjaga; detail bulu dan kumis halus masih perlu diperiksa pada latar kontras. Lite meninggalkan bentuk di sekitar mulut yang lebih buruk.
- **Coffee:** cangkir, tatakan dan sendok dianggap satu kelompok subjek. Pengguna belum bisa meminta hanya cangkir atau menyunting mask secara manual.
- **Camera:** subjek dan struktur tripod tipis terjaga pada contoh ini. Tetap periksa tepi diagonal dan lubang di antara struktur.
- **Glass:** mask mempertahankan sebagian transparansi dan pola kaca. Warna/refleksi latar asli masih dapat terbawa; hasil bukan rekonstruksi fisik pembiasan kaca. Lite lebih mendekati mask buram pada badan gelas.

Tidak ada mask ground truth dari sumber foto ini, sehingga tidak dilaporkan IoU atau skor akurasi buatan. Foto putih-di-putih, kain tipis dan rambut panjang masih membutuhkan set evaluasi yang lebih luas sebelum klaim kualitas dapat diperkuat.

## Batas memori dan ekspor

Header PNG/JPEG/WEBP diperiksa sebelum browser mendekode foto. Batas menjadi 32 MB, 12 MP dan sisi 8192 px. Header JPEG harus terbaca dalam 256 KiB pertama. Dimensi hasil decode juga diperiksa; perputaran EXIF tidak mengubah batas jumlah piksel.

Ekspor membaca dua array RGBA per pita 128 baris. Pada 4000 × 3000, total ukuran dua array sementara turun dari 96 MB menjadi sekitar 4,1 MB. Angka ini **bukan total RAM browser**: gambar sumber, canvas keluaran, canvas pita, encoding PNG dan pratinjau hasil masih memakai memori tambahan. Karena itu batas ukuran tetap diperlukan.

Uji browser dengan gambar sintetis 12 MP dan mask konstan menghasilkan PNG RGBA 4000 × 3000. Pada tiga kolom di seluruh 3000 baris, alfa 0/128/255 sumber menjadi 0/64/128, sesuai perkalian mask 128. Pemeriksaan ini mengisolasi compositor dengan respons mask deterministik, bukan uji AI. Foto EXIF Orientation=6 berukuran terkode 40 × 20 ditampilkan sebagai 20 × 40. Header PNG dengan dimensi ekstrem ditolak sebelum decode.

## Aksesibilitas dan antarmuka

Ditambahkan skip link, target fokus workspace, slider perbandingan yang selalu terlihat dan dapat mencapai 0–100%, nama grup ARIA, target sentuh lebih besar, indikator drag-drop dan batas unggahan yang jelas. Gestur vertikal pada area pratinjau tetap dapat menggulir halaman. Timer tidak diumumkan ulang setiap detik kepada pembaca layar; status/error tetap memiliki live region. Fokus diarahkan ke unduhan saat hasil selesai.

Pemeriksaan axe WCAG A/AA pada halaman utama dan halaman privasi menghasilkan nol pelanggaran otomatis setelah memperbaiki kontras. Dua glyph dekoratif yang tersembunyi dari pembaca layar memerlukan penilaian manual dari axe dan tidak membawa informasi. Keyboard Home/End pada slider bekerja. Ini bukan sertifikasi WCAG dan belum melibatkan NVDA/VoiceOver maupun ponsel fisik.

CSS disederhanakan menjadi CSS native karena aplikasi tidak memakai utility Tailwind dan loader khusus sempat mempertahankan hasil CSS lama saat pengembangan. Build dan tampilan baru diverifikasi kembali setelah perubahan.

## Biaya dan kapasitas

Dengan harga dasar yang diperiksa pada 15 Oktober 2026 (CPU USD 0,0000131/core/detik; memori USD 0,00000222/GiB/detik), resource yang diminta menghasilkan dasar sekitar USD 0,00008792/detik. Inferensi aktif 11–12 detik berada di sekitar USD 0,0010; 60 detik idle menambahkan sekitar USD 0,0053 jika dihitung pada resource yang diminta. Ini estimasi resource, bukan invoice: startup, pemakaian aktual yang lebih tinggi, biaya lain, kredit, Vercel dan Redis belum dimasukkan. Sumber: [Modal Pricing](https://modal.com/pricing).

Uji dua permintaan serentak melalui Next.js menghasilkan satu HTTP 200 dengan mask valid dalam 21,9 detik dan satu HTTP 429 dalam 60 ms, dengan Retry-After. Aplikasi menerapkan admission tunggal; pengujian ini tidak mengklaim throughput multi-container. Kuota Redis produksi tetap memerlukan konfigurasi akun sebagaimana sesi 1.

## Hosting dan pekerjaan akun

Konfigurasi Vercel tersedia dengan Root Directory `siluetra-web`, Node 24, region `iad1`, serta durasi route 240 detik. Metadata Open Graph, ikon Siluetra, robots/sitemap berbasis lingkungan, dan halaman `/privasi` tersedia. Email dukungan akan diisi pemilik setelah inbox siap.

Preview Vercel berhasil berstatus Ready setelah build Linux dengan Node 24: [buka preview](https://siluetra-vercel-session-2-jhnyvna10-masonyouth5-6475s-projects.vercel.app). Preview dilindungi Vercel Authentication dan membutuhkan login pemilik. Tidak ada kredensial backend atau Redis yang disertakan dalam deployment ini. Backend Modal sudah dideploy; frontend tanpa variabel akses dan Redis tetap menolak inferensi produksi. Pengujian browser lokal tidak menjadi pengganti uji inferensi pada deployment Vercel setelah konfigurasi tersebut diisi.

## Verifikasi akhir

- 14 tes Node dan 7 tes Python lulus; lint dan build Next.js lulus. Instalasi bersih `npm ci` serta build layanan Vercel juga lulus.
- Alur browser nyata memakai foto gelas CC0 3000 × 4000 menghasilkan unduhan PNG RGBA dengan dimensi yang sama dan rentang alfa 0–254. Pemeriksaan ini memakai backend Modal nyata, tanpa respons tiruan.
- Viewport efektif 330 CSS px memiliki scrollWidth 330 dan nol pelanggaran axe otomatis. Ini pengujian browser desktop dengan viewport kecil, bukan pengujian ponsel fisik.
- Tangkapan hasil akhir: `evaluation/session-2-result.png`.
- Email dukungan menunggu inbox pemilik; sementara halaman mengarahkan penguji kepada pemberi kode undangan.

Audit npm menemukan lima advisory high pada rantai dependensi **development ESLint → fast-glob → micromatch → braces**, terkait pola glob bersarang. Tidak ada input HTTP yang diteruskan ke rantai lint ini. Saran perbaikan otomatis saat audit mengarah ke downgrade konfigurasi Next yang tidak sesuai versi aplikasi; perlu pembaruan upstream yang kompatibel. Jangan menjalankan lint pada pola glob dari sumber tidak tepercaya.

Referensi teknis: [Modal cold starts](https://modal.com/docs/guide/cold-start), [Modal memory snapshots](https://modal.com/docs/guide/memory-snapshots), [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration), dan [scikit-image sample licensing](https://scikit-image.org/docs/stable/api/skimage.data.html).
