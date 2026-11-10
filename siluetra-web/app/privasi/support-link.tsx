"use client";

import { useState } from "react";

export default function SupportLink({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Deteksi apakah perangkat adalah desktop atau mobile
    const isMobile = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );

    if (!isMobile) {
      // Di perangkat desktop: cegah mailto: (yang sering macet) dan buka Gmail Web Compose di tab baru
      e.preventDefault();
      window.open(
        `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
    // Di perangkat HP (mobile): biarkan tautan `mailto:` berjalan normal
    // karena di HP, `mailto:` akan langsung membuka Aplikasi Gmail / Mail bawaan HP.
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard gagal/dibatasi
    }
  };

  return (
    <span className="support-link-group">
      <a href={`mailto:${email}`} onClick={handleClick}>
        {email}
      </a>
      <button
        type="button"
        onClick={handleCopy}
        className="support-copy-btn"
        title="Salin alamat email"
        aria-label="Salin alamat email"
      >
        {copied ? "Tersalin!" : "Salin"}
      </button>
    </span>
  );
}
