"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import SupportLink from "./support-link";

export default function PrivacyContent({
  support,
  publicMode,
}: {
  support: string;
  publicMode: boolean;
}) {
  const { lang } = useLang();
  const L = (id: string, en: string) => (lang === "en" ? en : id);
  const validEmail = !!support && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support);

  return (
    <main className="privacy-page">
      <Link href="/">{L("← Kembali ke Siluetra", "← Back to Siluetra")}</Link>
      <h1>{L("Foto Anda dan cara kami memprosesnya.", "Your photo and how we process it.")}</h1>
      <p>
        {publicMode
          ? L("Siluetra terbuka untuk pengguna yang masuk dengan akun Google.", "Siluetra is open to users who sign in with a Google account.")
          : L("Siluetra saat ini tersedia sebagai beta terbatas.", "Siluetra is currently available as a limited beta.")}{" "}
        {L(
          "Gunakan foto yang Anda miliki atau diizinkan untuk diproses. Periksa hasil sebelum menggunakannya.",
          "Use photos that you own or are permitted to process. Review the result before using it.",
        )}
      </p>
      <nav className="privacy-nav" aria-label={L("Navigasi bantuan", "Help navigation")}>
        <a href="#bantuan-cepat">{L("Bantuan cepat", "Quick help")}</a>
        <a href="#foto">{L("Privasi foto", "Photo privacy")}</a>
        <a href="#sesi">{L("Akun dan kuota", "Account and quota")}</a>
        <a href="#hasil">{L("Kualitas hasil", "Result quality")}</a>
        <a href="#kontak">{L("Hubungi kami", "Contact us")}</a>
      </nav>
      <section className="help-quick" id="bantuan-cepat" aria-labelledby="help-title">
        <h2 id="help-title">{L("Bantuan cepat", "Quick help")}</h2>
        <details>
          <summary>{L("Proses lama atau layanan sibuk", "Slow processing or busy service")}</summary>
          <p>
            {L(
              "Proses pertama bisa memerlukan hingga 3 menit. Biarkan halaman terbuka. Jika layanan sibuk, tunggu sesuai waktu yang ditampilkan sebelum mencoba lagi. Pembatalan tidak selalu menghentikan komputasi di server.",
              "The first run can take up to 3 minutes. Keep the page open. If the service is busy, wait for the time shown before trying again. Cancelling does not always stop computation on the server.",
            )}
          </p>
        </details>
        <details>
          <summary>{L("Kuota habis", "Quota used up")}</summary>
          <p>
            {L(
              "Lihat sisa kuota dan waktu tersedia kembali pada panel akun. Batas akun dan kapasitas bersama dihitung terpisah selama 24 jam sejak permintaan pertama diterima. Ganti browser tidak mengatur ulang kuota akun.",
              "Check your remaining quota and when it becomes available again in the account panel. Account limits and shared capacity are counted separately for 24 hours from the first request. Switching browsers does not reset your account quota.",
            )}
          </p>
        </details>
        <details>
          <summary>{L("Tidak bisa masuk dengan Google", "Cannot sign in with Google")}</summary>
          <p>
            {L(
              "Kembali ke halaman utama dan coba tombol Masuk dengan Google. Pastikan browser mengizinkan cookie situs. Jika dibatalkan atau gagal, foto mungkin perlu dipilih kembali. Hubungi bantuan jika masalah berlanjut.",
              "Go back to the home page and try the Sign in with Google button. Make sure your browser allows site cookies. If it is cancelled or fails, you may need to choose your photo again. Contact support if the problem continues.",
            )}
          </p>
        </details>
        <details>
          <summary>{L("Rambut atau objek transparan kurang bersih", "Hair or transparent objects look unclean")}</summary>
          <p>
            {L(
              "Gunakan foto tajam dengan subjek terpisah jelas dari latar. Periksa hasil pada latar putih dan gelap, gunakan pembesaran 100%, lalu unduh PNG. Siluetra belum menyediakan kuas koreksi manual.",
              "Use a sharp photo where the subject is clearly separated from the background. Check the result on white and dark backgrounds, use 100% zoom, then download the PNG. Siluetra does not yet offer a manual correction brush.",
            )}
          </p>
        </details>
      </section>
      <h2 id="foto">{L("Foto yang dikirim", "Photos that are sent")}</h2>
      <p>
        {L(
          "Saat Anda memilih berkas, foto dibaca di browser. Saat memilih Hapus latar, browser mengirim salinan JPEG dengan sisi maksimal 1024 px ke server Siluetra, lalu ke layanan komputasi Modal. Salinan ini diperlukan untuk menghitung mask AI. Hasil disusun sebagai PNG pada dimensi asli di browser.",
          "When you choose a file, the photo is read in your browser. When you choose Remove background, the browser sends a JPEG copy with a maximum side of 1024 px to the Siluetra server, then to the Modal compute service. This copy is needed to compute the AI mask. The result is assembled as a PNG at the original dimensions in your browser.",
        )}
      </p>
      <p>
        {L(
          "Kode aplikasi tidak menyimpan foto unggahan ke database atau penyimpanan berkas, dan tidak memasukkan foto atau mask ke log. Foto dan hasil tetap dapat berada di memori selama pemrosesan. Penyedia hosting dan Modal memiliki kebijakan serta log operasional sendiri; karena itu kami tidak menjanjikan bahwa seluruh jejak pemrosesan dihapus seketika.",
          "The application code does not store uploaded photos in a database or file storage, and does not put photos or masks in logs. Photos and results may remain in memory during processing. The hosting provider and Modal have their own policies and operational logs; therefore we do not promise that all processing traces are deleted instantly.",
        )}
      </p>
      <p>
        {L(
          "Jika Anda memilih foto sebelum masuk Google, satu salinan disimpan sementara di browser perangkat ini agar pilihan dapat dipulihkan setelah login. Salinan dihapus saat dipulihkan; setelah 15 menit salinan kedaluwarsa dan dihapus pada kunjungan berikutnya. Anda juga dapat menghapusnya melalui pengaturan data situs browser.",
          "If you choose a photo before signing in with Google, one copy is stored temporarily in this device's browser so your selection can be restored after login. The copy is deleted when restored; after 15 minutes it expires and is deleted on your next visit. You can also delete it through your browser's site data settings.",
        )}
      </p>
      <h2 id="sesi">{L("Sesi dan kuota", "Session and quota")}</h2>
      {publicMode ? (
        <p>
          {L(
            "Login menggunakan Google dan sesi akun dikelola oleh Supabase Auth. Penyedia autentikasi menerima informasi dasar seperti email dan profil Google. Siluetra menampilkan email akun dan memakai ID akun yang di-hash untuk menghitung batas penggunaan. Kami tidak meminta akses Gmail atau Google Drive. Cookie sesi menggunakan HttpOnly, SameSite=Lax, serta Secure pada produksi. Keluar mencabut sesi browser ini. Untuk pertanyaan atau permintaan penghapusan akun, hubungi alamat bantuan di bawah.",
            "Sign-in uses Google and account sessions are managed by Supabase Auth. The authentication provider receives basic information such as your email and Google profile. Siluetra shows your account email and uses a hashed account ID to count usage limits. We do not request access to Gmail or Google Drive. Session cookies use HttpOnly, SameSite=Lax, and Secure in production. Signing out revokes this browser's session. For questions or account deletion requests, contact the support address below.",
          )}
        </p>
      ) : (
        <p>
          {L(
            "Cookie sesi beta diperlukan untuk mengizinkan pemrosesan. Cookie ini bertahan hingga delapan jam, menggunakan HttpOnly dan SameSite=Strict, serta Secure saat dihosting pada produksi. Keluar menghapus cookie pada browser ini. Hubungi pengelola jika kode akses perlu dicabut atau diganti.",
            "A beta session cookie is required to allow processing. This cookie lasts up to eight hours, uses HttpOnly and SameSite=Strict, and is Secure when hosted in production. Signing out deletes the cookie in this browser. Contact the maintainer if an access code needs to be revoked or replaced.",
          )}
        </p>
      )}
      <p>
        {L("Penyimpanan kuota berisi pengenal ", "Quota storage contains a hashed identifier of the ")}
        {publicMode ? L("akun", "account") : L("penguji", "tester")}
        {L(
          " yang di-hash, penghitung pemakaian dan masa berlakunya. Server mencatat ID permintaan acak, status, hasil dan waktu proses. Kode akses, cookie dan foto tidak dimasukkan dalam log aplikasi. Masa simpan log hosting ditentukan oleh konfigurasi penyedia.",
          ", a usage counter and its expiry. The server records a random request ID, status, outcome and processing time. Access codes, cookies and photos are not included in application logs. Hosting log retention is determined by the provider's configuration.",
        )}
      </p>
      <h2 id="hasil">{L("Batas hasil dan pembatalan", "Result limits and cancellation")}</h2>
      <p>
        {L(
          "Ekspor mempertahankan dimensi asli, sementara detail mask dihitung hingga 1024 px. Rambut, kaca, bayangan dan detail kecil dapat menghasilkan pemisahan yang kurang tepat. Pembatalan menghentikan penantian di browser; proses komputasi yang sudah dimulai mungkin tetap berjalan dan dihitung dalam kuota.",
          "Export keeps the original dimensions, while mask detail is computed up to 1024 px. Hair, glass, shadows and small details may produce less accurate separation. Cancelling stops waiting in the browser; computation that has already started may keep running and count toward your quota.",
        )}
      </p>
      <h2 id="kontak">{L("Bantuan", "Help")}</h2>
      <p>
        {validEmail ? (
          <>
            {L("Hubungi ", "Contact ")}
            <SupportLink email={support} />.
          </>
        ) : (
          L("Hubungi pengelola yang memberikan kode undangan Anda.", "Contact the maintainer who gave you your invitation code.")
        )}{" "}
        {L(
          "Saat melaporkan kegagalan, sertakan pesan error dan ID permintaan bila tersedia. Jangan kirim kode akses atau foto privat melalui kanal publik.",
          "When reporting a failure, include the error message and request ID if available. Do not send access codes or private photos through public channels.",
        )}
      </p>
    </main>
  );
}
