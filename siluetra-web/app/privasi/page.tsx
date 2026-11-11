import type { Metadata } from "next";
import { siteUrl } from "@/lib/site-url";
import { publicAccessEnabled } from "@/lib/access-mode";
import PrivacyContent from "./privacy-content";

export const metadata: Metadata = { title: "Privasi & bantuan — Siluetra", description: "Cara Siluetra memproses foto, mengelola akses, dan membatasi pemakaian layanan.", ...(siteUrl() ? { alternates: { canonical: "/privasi" } } : {}) };

export default function Privacy() {
  const support = process.env.SILUETRA_SUPPORT_EMAIL || "siluetrasupports@gmail.com";
  const publicMode = publicAccessEnabled();
  return <PrivacyContent support={support} publicMode={publicMode} />;
}
