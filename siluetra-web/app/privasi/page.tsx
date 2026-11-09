import type { Metadata } from "next";
import Link from "next/link";
import { siteUrl } from "@/lib/site-url";
import { publicAccessEnabled } from "@/lib/access-mode";

export const metadata: Metadata = { title: "Privasi & bantuan — Siluetra", description: "Cara Siluetra memproses foto, mengelola akses, dan membatasi pemakaian layanan.", ...(siteUrl() ? { alternates: { canonical: "/privasi" } } : {}) };

export default function Privacy() {
  const support = process.env.SILUETRA_SUPPORT_EMAIL || "siluetrasupports@gmail.com";
  const publicMode = publicAccessEnabled();
  return <main className="privacy-page">
    <Link href="/">← Kembali ke Siluetra</Link>
    <h1>Foto Anda dan cara kami memprosesnya.</h1>
    <p>{publicMode ? "Siluetra terbuka untuk pengguna yang masuk dengan akun Google." : "Siluetra saat ini tersedia sebagai beta terbatas."} Gunakan foto yang Anda miliki atau diizinkan untuk diproses. Periksa hasil sebelum menggunakannya.</p>
    <nav className="privacy-nav" aria-label="Navigasi bantuan"><a href="#bantuan-cepat">Bantuan cepat</a><a href="#foto">Privasi foto</a><a href="#sesi">Akun dan kuota</a><a href="#hasil">Kualitas hasil</a><a href="#kontak">Hubungi kami</a></nav>
    <section className="help-quick" id="bantuan-cepat" aria-labelledby="help-title"><h2 id="help-title">Bantuan cepat</h2>
      <details><summary>Proses lama atau layanan sibuk</summary><p>Proses pertama bisa memerlukan hingga 3 menit. Biarkan halaman terbuka. Jika layanan sibuk, tunggu sesuai waktu yang ditampilkan sebelum mencoba lagi. Pembatalan tidak selalu menghentikan komputasi di server.</p></details>
      <details><summary>Kuota habis</summary><p>Lihat sisa kuota dan waktu tersedia kembali pada panel akun. Batas akun dan kapasitas bersama dihitung terpisah selama 24 jam sejak permintaan pertama diterima. Ganti browser tidak mengatur ulang kuota akun.</p></details>
      <details><summary>Tidak bisa masuk dengan Google</summary><p>Kembali ke halaman utama dan coba tombol Masuk dengan Google. Pastikan browser mengizinkan cookie situs. Jika dibatalkan atau gagal, foto mungkin perlu dipilih kembali. Hubungi bantuan jika masalah berlanjut.</p></details>
      <details><summary>Rambut atau objek transparan kurang bersih</summary><p>Gunakan foto tajam dengan subjek terpisah jelas dari latar. Periksa hasil pada latar putih dan gelap, gunakan pembesaran 100%, lalu unduh PNG. Siluetra belum menyediakan kuas koreksi manual.</p></details>
    </section>
    <h2 id="foto">Foto yang dikirim</h2>
    <p>Saat Anda memilih berkas, foto dibaca di browser. Saat memilih Hapus latar, browser mengirim salinan JPEG dengan sisi maksimal 1024 px ke server Siluetra, lalu ke layanan komputasi Modal. Salinan ini diperlukan untuk menghitung mask AI. Hasil disusun sebagai PNG pada dimensi asli di browser.</p>
    <p>Kode aplikasi tidak menyimpan foto unggahan ke database atau penyimpanan berkas, dan tidak memasukkan foto atau mask ke log. Foto dan hasil tetap dapat berada di memori selama pemrosesan. Penyedia hosting dan Modal memiliki kebijakan serta log operasional sendiri; karena itu kami tidak menjanjikan bahwa seluruh jejak pemrosesan dihapus seketika.</p>
    <p>Jika Anda memilih foto sebelum masuk Google, satu salinan disimpan sementara di browser perangkat ini agar pilihan dapat dipulihkan setelah login. Salinan dihapus saat dipulihkan; setelah 15 menit salinan kedaluwarsa dan dihapus pada kunjungan berikutnya. Anda juga dapat menghapusnya melalui pengaturan data situs browser.</p>
    <h2 id="sesi">Sesi dan kuota</h2>
    {publicMode ? <p>Login menggunakan Google dan sesi akun dikelola oleh Supabase Auth. Penyedia autentikasi menerima informasi dasar seperti email dan profil Google. Siluetra menampilkan email akun dan memakai ID akun yang di-hash untuk menghitung batas penggunaan. Kami tidak meminta akses Gmail atau Google Drive. Cookie sesi menggunakan HttpOnly, SameSite=Lax, serta Secure pada produksi. Keluar mencabut sesi browser ini. Untuk pertanyaan atau permintaan penghapusan akun, hubungi alamat bantuan di bawah.</p> : <p>Cookie sesi beta diperlukan untuk mengizinkan pemrosesan. Cookie ini bertahan hingga delapan jam, menggunakan HttpOnly dan SameSite=Strict, serta Secure saat dihosting pada produksi. Keluar menghapus cookie pada browser ini. Hubungi pengelola jika kode akses perlu dicabut atau diganti.</p>}
    <p>Penyimpanan kuota berisi pengenal {publicMode ? "akun" : "penguji"} yang di-hash, penghitung pemakaian dan masa berlakunya. Server mencatat ID permintaan acak, status, hasil dan waktu proses. Kode akses, cookie dan foto tidak dimasukkan dalam log aplikasi. Masa simpan log hosting ditentukan oleh konfigurasi penyedia.</p>
    <h2 id="hasil">Batas hasil dan pembatalan</h2>
    <p>Ekspor mempertahankan dimensi asli, sementara detail mask dihitung hingga 1024 px. Rambut, kaca, bayangan dan detail kecil dapat menghasilkan pemisahan yang kurang tepat. Pembatalan menghentikan penantian di browser; proses komputasi yang sudah dimulai mungkin tetap berjalan dan dihitung dalam kuota.</p>
    <h2 id="kontak">Bantuan</h2>
    <p>{support && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support) ? <>Hubungi <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(support)}`} target="_blank" rel="noopener noreferrer">{support}</a>.</> : "Hubungi pengelola yang memberikan kode undangan Anda."} Saat melaporkan kegagalan, sertakan pesan error dan ID permintaan bila tersedia. Jangan kirim kode akses atau foto privat melalui kanal publik.</p>
  </main>;
}
