# Arah Perbaikan Kualitas Pemisahan Latar Siluetra

Dokumen ini merangkum akar masalah kualitas pemisahan latar pada Siluetra saat ini (khususnya saat dibandingkan dengan layanan seperti Remove.bg pada ilustrasi/anime berlatar kompleks dan detail tepi halus) serta peta jalan teknis bertahap agar kualitas hasil semakin mendekati standar produksi komersial tanpa merusak efisiensi biaya dan keamanan arsitektur yang sudah berjalan.

---

## 1. Kondisi Arsitektur Saat Ini

Pipeline pemrosesan Siluetra terdiri dari dua tahap terpisah:

1. **Backend Inferensi ([backend/modal_app.py](file:///d:/Projects/Siluetra/siluetra-web/backend/modal_app.py), [backend/inference.py](file:///d:/Projects/Siluetra/siluetra-web/backend/inference.py), [backend/processing.py](file:///d:/Projects/Siluetra/siluetra-web/backend/processing.py)):**
   - Klien mengirim JPEG terkompresi dengan sisi maksimum `1024 px` ke `/api/remove-background` ([app/api/remove-background/route.ts](file:///d:/Projects/Siluetra/siluetra-web/app/api/remove-background/route.ts), [lib/modal-proxy.ts](file:///d:/Projects/Siluetra/siluetra-web/lib/modal-proxy.ts)).
   - Modal menjalankan container CPU (`cpu=4`, `memory=16384`, `timeout=120`) dengan satu model ONNX: **`BiRefNet-general-epoch_244.onnx`**.
   - `predict_mask` melakukan *letterbox padding* ke kanvas `1024 × 1024` berwarna abu-abu `(128, 128, 128)`, menjalankan inferensi ONNX, lalu memproses probabilitas melalui `refine_alpha` (`low_thresh=0.18`, `high_thresh=0.88`, kurva *smoothstep*, adaptasi warna latar `BG_LOW_THRESH=0.55`, dan filter pulau terpisah `scipy.ndimage.label`) sebelum mengembalikan mask grayscale `LANCZOS` pada dimensi input.
2. **Komposisi Resolusi Penuh di Klien ([lib/compose-png.ts](file:///d:/Projects/Siluetra/siluetra-web/lib/compose-png.ts), [lib/alpha-mask.ts](file:///d:/Projects/Siluetra/siluetra-web/lib/alpha-mask.ts)):**
   - Mask dari server digabung dengan gambar asli beresolusi penuh (hingga 12 MP / 8192 px) secara bertahap per *stripe* agar pemakaian RAM browser tetap rendah.
   - Untuk latar non-*chroma-key*, `defringeRgba` membersihkan halo warna latar pada piksel semi-transparan (`0 < alpha < 240`), dan hasilnya dapat disempurnakan manual lewat Kuas Koreksi ([app/brush-editor.tsx](file:///d:/Projects/Siluetra/siluetra-web/app/brush-editor.tsx)).

---

## 2. Akar Masalah Kualitas yang Teridentifikasi

Pengujian nyata pada gambar animasi berlatar kompleks (langit gradien + dedaunan + batang pohon + beberapa karakter dengan garis outline tegas) dan inspeksi kode menunjukkan lima penyebab utama kesenjangan hasil terhadap Remove.bg:

1. **Domain Gap Model Tunggal (`BiRefNet-general`):**
   - `BiRefNet-general` dilatih terutama pada foto dunia nyata (*natural photography*), di mana subjek biasanya terpisah dari latar lewat *depth-of-field*, pencahayaan, dan tekstur nyata.
   - Pada ilustrasi/anime *cel-shaded* 2D, karakter dan latar sama-sama datar dan bergaris tegas. Model foto umum sering memberi probabilitas foreground tinggi (`> 0.55`, bahkan mendekati solid) pada bagian latar yang terkurung lekukan pose (misalnya langit atau daun di sela lengan dan bahu karakter).
2. **Tidak Ada Penyelarasan Tepi Berbasis Gambar (*Edge-Aware Refinement*):**
   - Mask saat ini murni berasal dari peta probabilitas `1024 px` yang diperhalus dengan *smoothstep* dan di-upscale memakai `LANCZOS`.
   - Tidak ada mekanisme *edge-snapping* (seperti **Guided Filter**, *bilateral solver*, atau penyelarasan gradien tepi) yang memaksa batas mask berhenti tepat di garis kontur hitam karakter atau helai rambut tajam pada gambar asli.
3. **Keterbatasan Heuristik Warna Latar (`background_similarity`):**
   - Penyesuaian ambang di `refine_alpha` bekerja efektif bila warna latar cukup seragam dan model hanya ragu ringan (`0.18–0.55`).
   - Pada latar multi-warna/gradien (langit biru-putih, daun hijau gelap, batang pohon cokelat, rumput), sebagian warna latar mirip dengan kulit, rambut, atau bayangan karakter sehingga diredam oleh guard `BG_FG_OVERLAP_LIMIT = 0.35`, sementara patch latar berkeyakinan `> 0.55` tetap lolos.
4. **Batas Peran *Defringe* Klien:**
   - `defringeRgba` hanya memperbaiki kontaminasi warna RGB pada tepi semi-transparan (`0 < alpha < 240`). Jika mask server sudah memberi nilai `alpha >= 240` pada sisa latar, klien tetap mempertahankannya sebagai area solid.
5. **Pengaruh *Letterbox Padding* `(128, 128, 128)`:**
   - Menempelkan gambar non-persegi di tengah pita abu-abu `(128, 128, 128)` menciptakan batas buatan yang bersentuhan langsung dengan subjek di tepi atas/bawah gambar—berbeda dari distribusi pelatihan `BiRefNet` yang menerima resize penuh `1024 × 1024`.

---

## 3. Peta Jalan Perbaikan (Prioritas Bertahap)

### Fase 1 — Penyempurnaan Pipeline & Penyelarasan Tepi *(Dampak Cepat, Infrastruktur Tetap)*

1. **Uji A/B *Letterbox Padding* vs *Direct Square Resize* + Kalibrasi `refine_alpha` (`backend/inference.py`):**
   - Lakukan evaluasi terukur antara mode *letterbox* `(128, 128, 128)` dan resize langsung `1024 × 1024` (serta opsi *edge/reflection padding* bila tetap menjaga rasio aspek).
   - Evaluasi apakah `background_similarity` memberi keuntungan bersih di set uji lengkap atau perlu dibatasi hanya pada area yang bersebelahan dengan border gambar (*flood-fill / border-connected uncertainty*), agar tidak menimbulkan potongan kasar pada latar majemuk.
2. **Fast Guided Filter Memakai Gambar Asli sebagai *Guide*:**
   - Jalankan **Guided Filter** berkecepatan tinggi terhadap mask (menggunakan citra asli grayscale/RGB sebagai *guide* di sekitar pita tepi `0 < alpha < 1`).
   - **Target efek:** batas mask menjadi tajam dan "menempel" mengikuti garis outline tegas pada ilustrasi maupun tepi rambut/kain pada foto beresolusi penuh, bukan melengkung kabur mengikuti grid fitur `1024 px`.
   - Bisa diterapkan di server (pada referensi `1024 px`) dan/atau langsung di browser pada dimensi asli (di dalam `composePng` per stripe) agar tidak perlu menaikkan payload jaringan ke Modal.

### Fase 2 — Dukungan Model Spesialis Domain *(Mengatasi Kasus Animasi & Subjek Sulit)*

1. **Benchmark & Tambah Model Khusus Ilustrasi / Matting:**
   - Evaluasi **model spesialis anime/ilustrasi** (mis. `isnet-anime` atau model segmentasi ilustrasi berlisensi terbuka yang kompatibel dengan ONNX Runtime) berdampingan dengan `BiRefNet-general` dan varian *matting* (`BiRefNet-matting` / *alpha matting* untuk rambut halus & kaca).
2. **Mode Pemrosesan atau Routing Cerdas:**
   - **Opsi UX paling jelas & rendah risiko:** tambahkan pemilih mode ringan di ruang kerja (misalnya **`Otomatis / Umum`** vs **`Anime & Ilustrasi`** atau **`Detail Halus / Matting`**) tanpa mengubah antarmuka utama yang sudah ringkas.
   - **Routing otomatis (tahap lanjut):** deteksi ringan karakteristik ilustrasi *flat/cel-shaded* vs fotografi nyata apabila sudah teruji akurasinya pada benchmark tanpa false-positive.
   - Perhatikan batas memori container Modal (`16 GiB`) dan ukuran image jika menyimpan lebih dari satu file `.onnx`; hindari cold-start berat dengan memuat model kedua secara *lazy* atau memisahkan endpoint/kelas Modal per model bila diperlukan.
3. **Peningkatan *Colour Decontamination* (`lib/alpha-mask.ts`):**
   - Perkuat `defringeRgba` untuk kasus tepi rambut tipis di atas latar terang/gelap kontras tinggi dengan memperhitungkan jarak warna lokal dan mencegah pendarahan warna antar bagian pakaian yang berbeda warna di dekat batas.

### Fase 3 — Peningkatan Resolusi Tinggi, Kuas Cerdas, & Performa

1. **Refinement Pita Tepi Resolusi Penuh / *Tile-Based Trimap*:**
   - Untuk foto beresolusi sangat tinggi (mis. > 2000 px dengan banyak detail helai rambut atau kisi tipis), gunakan hasil inferensi global `1024 px` untuk menentukan pita area abu-abu (*unknown trimap band*), lalu lakukan penajaman lokal berbasis *matting* / *guided filter* pada resolusi asli.
2. **Smart Cleanup Tools di Kuas Koreksi (`app/brush-editor.tsx`):**
   - Tambahkan alat bantu praktis di samping kuas bulat biasa: **Color-Aware / Edge-Snapping Eraser** atau **Region Fill / Magic Erase** sekali klik untuk langsung membuang kantong latar yang terkurung (seperti celah langit atau sela di antara dua orang) tanpa harus menyapu manual piksel demi piksel.
3. **Evaluasi Runtime GPU Entry-Level di Modal:**
   - Saat ini inferensi CPU 4-core berkisar ~11–12 detik setelah container panas ([docs/session-2.md](file:///d:/Projects/Siluetra/siluetra-web/docs/session-2.md#L15)).
   - Jika Fase 1 & 2 menambah tahap refinement atau model kedua sehingga latensi mendekati batas timeout, uji peralihan ke GPU entry-level (mis. T4/L4 dengan ONNX `CUDAExecutionProvider`) sambil membandingkan biaya aktual per permintaan terhadap anggaran saat ini.

---

## 4. Protokol Evaluasi & Gerbang Rilis (Wajib Sebelum Deploy)

Agar setiap perubahan benar-benar meningkatkan kualitas rata-rata (tidak hanya memperbaiki satu gambar lalu merusak kategori lain), tetapkan standar verifikasi berikut sebelum deploy ke produksi:

1. **Golden Benchmark Set Tetap (`siluetra-web/evaluation/`):**
   Kumpulkan minimal 15–20 foto uji tetap yang mencakup 5 kategori:
   - Produk / objek di latar studio polos maupun bertekstur.
   - Potret manusia dengan rambut berantakan dan helai halus.
   - Benda transparan / reflektif (kaca, kacamata, botol).
   - **Animasi / ilustrasi *cel-shaded* ber-outline tegas dengan latar pemandangan kompleks** (termasuk kasus seperti Team 7).
   - Kasus batas sulit: subjek terang/putih di atas latar terang/putih.
2. **Pemeriksaan Berdampingan (*Side-by-Side Diff*):**
   - Bandingkan hasil `sebelum` vs `sesudah` perubahan pada seluruh Golden Set memakai skrip di `backend/render_evaluation.py` di atas latar checkerboard, putih, dan gelap (serta bandingkan secara visual dengan benchmark referensi).
   - Pastikan perbaikan pada kategori ilustrasi/anime **tidak mengikis** rambut halus, kacamata, atau subjek putih di atas latar putih.
3. **Regression & Resource Gate:**
   - Seluruh unit test Python (`backend.test_inference`, `backend.test_processing`), tes Node.js (`npm test`), dan `npm run build` wajib lulus 100%.
   - Catat `inference_ms`, penggunaan memori container Modal, dan ukuran hasil ekspor PNG pada gambar 12 MP sebelum melepas ke produksi.
