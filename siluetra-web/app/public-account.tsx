"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";

function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export default function PublicAccount({
  onAuthChange,
  quotaLimits,
  processing,
  revision,
  beforeSignIn,
}: {
  onAuthChange: (signedIn: boolean) => void;
  quotaLimits: { perAccount: number; global: number };
  processing: boolean;
  revision: number;
  beforeSignIn: () => Promise<void>;
}) {
  const { lang, t } = useLang();
  const [email, setEmail] = useState<string | null>(null);
  const [usage, setUsage] = useState<{
    account: { remaining: number; limit: number; resetsAt: number | null };
    shared: { remaining: number; limit: number; resetsAt: number | null };
  } | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const requestVersion = useRef(0);
  const onAuthChangeRef = useRef(onAuthChange);
  const lastSignedInRef = useRef<boolean | null>(null);
  const cleanedUrlRef = useRef(false);

  useEffect(() => {
    onAuthChangeRef.current = onAuthChange;
  }, [onAuthChange]);

  useEffect(() => {
    if (!cleanedUrlRef.current && typeof window !== "undefined") {
      cleanedUrlRef.current = true;
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.has("auth_error") || currentUrl.searchParams.has("code")) {
        currentUrl.searchParams.delete("auth_error");
        currentUrl.searchParams.delete("code");
        window.history.replaceState(null, "", currentUrl.pathname + currentUrl.search + currentUrl.hash);
      }
    }

    const controller = new AbortController();

    async function checkSession() {
      const version = ++requestVersion.current;
      try {
        const response = await fetch("/api/session", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (version !== requestVersion.current) return;

        if (!response.ok) {
          throw new Error(data.message || "Tidak dapat memeriksa akun.");
        }

        const signedIn = data.authenticated === true;
        setEmail(signedIn ? data.email : null);
        setUsage(signedIn ? data.usage : null);

        if (lastSignedInRef.current !== signedIn) {
          lastSignedInRef.current = signedIn;
          onAuthChangeRef.current(signedIn);
        }
      } catch (error) {
        if (controller.signal.aborted || version !== requestVersion.current) return;
        setEmail(null);
        if (lastSignedInRef.current !== false) {
          lastSignedInRef.current = false;
          onAuthChangeRef.current(false);
        }
        setMessage(
          error instanceof Error
            ? error.message
            : "Tidak dapat memeriksa akun. Silakan muat ulang."
        );
      } finally {
        if (!controller.signal.aborted && version === requestVersion.current) {
          setChecking(false);
        }
      }
    }

    void checkSession();
    return () => controller.abort();
  }, [revision]);

  async function signIn() {
    setBusy(true);
    setMessage("");
    try {
      await beforeSignIn();
      window.location.href = "/api/auth/google";
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat menghubungi layanan login."
      );
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    requestVersion.current++;
    setMessage("");
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Gagal keluar.");
      setEmail(null);
      setUsage(null);
      if (lastSignedInRef.current !== false) {
        lastSignedInRef.current = false;
        onAuthChangeRef.current(false);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal keluar. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const resetLabel = (time: number | null) =>
    time
      ? new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(time)
      : t("dimulai saat proses pertama");

  const remainingQuota = usage?.account.remaining ?? 0;
  const maxQuota = usage?.account.limit || quotaLimits.perAccount;
  const quotaPercent = Math.max(0, Math.min(100, (remainingQuota / maxQuota) * 100));

  return (
    <>
      {email ? (
        <div className="account-user-card">
          <div className="account-user-info">
            <span className="account-avatar-initial" aria-hidden="true">
              {email.charAt(0).toUpperCase()}
            </span>
            <div className="account-meta">
              <span className="account-email-text" title={email}>
                {email}
              </span>
              <span className="account-badge-sub">
                <span className="live-dot-mini" aria-hidden="true" />
                {t("Akun Google aktif")}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="account-logout-btn"
            disabled={checking || busy || processing}
            onClick={signOut}
            title={t("Keluar dari akun")}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{busy ? t("Keluar...") : t("Keluar")}</span>
          </button>
        </div>
      ) : (
        <div className="account-intro">
          <h2 id="beta-title">{t("Masuk untuk memproses")}</h2>
          <p>
            {t("Masuk dengan Google untuk mendapatkan")} {quotaLimits.perAccount} {t("percobaan setiap 24 jam dengan hasil resolusi penuh.")}
          </p>
          <button
            type="button"
            className="google-popup-btn"
            style={{ marginTop: 14 }}
            disabled={checking || busy || processing}
            onClick={signIn}
          >
            <GoogleLogo size={18} />
            <span>{checking ? t("Memeriksa...") : busy ? t("Menghubungkan...") : t("Masuk dengan Google")}</span>
          </button>
        </div>
      )}

      {email && (
        <div className="quota-box" role="status">
          <div className="quota-header-row">
            <span className="quota-title">{t("Kuota Harian")}</span>
            <span className="quota-badge-pill">
              {remainingQuota} / {maxQuota} {t("percobaan")}
            </span>
          </div>

          <div className="quota-bar-track" aria-hidden="true">
            <div
              className="quota-bar-fill"
              style={{ width: `${quotaPercent}%` }}
            />
          </div>

          <span className="quota-subtext">
            {t("Kuota tersedia kembali:")} {resetLabel(usage?.account.resetsAt ?? null)}.
            {usage?.shared && (
              <> {t("Kapasitas bersama tersisa")} {usage.shared.remaining} {t("dari")} {usage.shared.limit}.</>
            )}
          </span>
        </div>
      )}

      <details className="quota-details">
        <summary>{t("Tentang kuota dan batas penggunaan")}</summary>
        <p>
          {t("Maksimal")} {quotaLimits.perAccount} {t("percobaan per akun dan")}{" "}
          {quotaLimits.global} {t("percobaan bersama setiap 24 jam. Kuota berlaku di semua perangkat dengan akun Google yang sama.")}
        </p>
      </details>

      {message && (
        <p className="access-message" role="status">
          {t(message)}
        </p>
      )}
    </>
  );
}