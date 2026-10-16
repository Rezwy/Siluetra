"use client";

import { useEffect, useRef, useState } from "react";

export default function PublicAccount({ onAuthChange, quotaLimits, processing, revision, beforeSignIn }: {
  onAuthChange: (signedIn: boolean) => void;
  quotaLimits: { perAccount: number; global: number };
  processing: boolean;
  revision: number;
  beforeSignIn: () => Promise<void>;
}) {
  const [email, setEmail] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ account: { remaining: number; limit: number; resetsAt: number | null }; shared: { remaining: number; limit: number; resetsAt: number | null } } | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const requestVersion = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(window.location.href);
    const authError = url.searchParams.has("auth_error");
    if (authError) {
      url.searchParams.delete("auth_error");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    async function refresh() {
      const version = ++requestVersion.current;
      try {
        const response = await fetch("/api/session", { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (version !== requestVersion.current) return;
        if (!response.ok) throw new Error(data.message || "Tidak dapat memeriksa akun.");
        if (authError) setMessage("Login Google belum berhasil. Coba lagi dari tombol di bawah.");
        const signedIn = data.authenticated === true;
        setEmail(signedIn ? data.email : null);
        setUsage(signedIn ? data.usage : null);
        onAuthChange(signedIn);
      } catch (error) {
        if (controller.signal.aborted || version !== requestVersion.current) return;
        setEmail(null);
        onAuthChange(false);
        setMessage(error instanceof Error ? error.message : "Tidak dapat memeriksa akun. Muat ulang halaman.");
      } finally {
        if (!controller.signal.aborted && version === requestVersion.current) setChecking(false);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); };
  }, [onAuthChange, revision]);

  async function signIn() {
    setBusy(true);
    setMessage("");
    try {
      await beforeSignIn();
      const response = await fetch("/api/auth/google", { method: "POST" });
      const data = await response.json();
      if (!response.ok || typeof data.url !== "string") throw new Error(data.message || "Tidak dapat memulai login Google.");
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi layanan. Coba lagi.");
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    requestVersion.current++;
    setMessage("");
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Gagal keluar. Coba lagi.");
      setEmail(null);
      setUsage(null);
      onAuthChange(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal keluar. Coba lagi.");
    } finally { setBusy(false); }
  }

  const resetLabel = (time: number | null) => time ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(time) : "dimulai saat proses pertama";
  return <>
    <div className="account-intro">
      <h2 id="beta-title">{email ? "Akun Anda" : "Masuk untuk memproses"}</h2>
      <p>{email ? "Kuota berlaku di semua browser dengan akun yang sama." : `Pilih foto terlebih dahulu. Masuk dengan Google untuk ${quotaLimits.perAccount} percobaan setiap 24 jam.`}</p>
    </div>
    <div className="access-session">
      {email && <span title={email}>{email}</span>}
      <button type="button" disabled={checking || busy || processing} onClick={email ? signOut : signIn}>
        {checking ? "Memeriksa akun..." : busy ? "Mohon tunggu..." : email ? "Keluar" : "Masuk dengan Google"}
      </button>
    </div>
    {email && <div className="usage-summary" role="status">
      {usage ? <><strong>Sisa {usage.account.remaining} dari {usage.account.limit} percobaan</strong><span>Kuota akun tersedia kembali: {resetLabel(usage.account.resetsAt)}.</span><span>Kapasitas bersama tersisa {usage.shared.remaining} dari {usage.shared.limit}. {usage.shared.remaining === 0 && `Tersedia kembali ${resetLabel(usage.shared.resetsAt)}.`}</span></> : <span>Informasi sisa kuota belum tersedia. Batas tetap diperiksa saat memproses.</span>}
    </div>}
    <details className="quota-details"><summary>Tentang kuota dan login</summary><p>Maksimal {quotaLimits.perAccount} percobaan per akun dan {quotaLimits.global} percobaan bersama setiap 24 jam, dihitung sejak proses pertama diterima. Percobaan yang diterima tetap dihitung jika proses gagal atau dibatalkan. Foto yang Anda pilih disimpan sementara di perangkat ini selama login Google (maksimal 15 menit), lalu dipulihkan dan dihapus dari penyimpanan sementara saat kembali. Jika login batal, foto kedaluwarsa diabaikan dan dihapus saat kunjungan berikutnya.</p></details>
    {message && <p className="access-message" role="status">{message}</p>}
  </>;
}
