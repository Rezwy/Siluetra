import type { Metadata } from "next";
import localFont from "next/font/local";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/site-url";

// Muat Satoshi Variable font dari folder app/fonts/
const satoshi = localFont({
  src: "./fonts/Satoshi-Variable.woff2",
  variable: "--font-satoshi",
  display: "swap",
  weight: "300 900",
});

const space = Space_Grotesk({ variable: "--font-space", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(
    siteUrl() ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000"),
  ),
  title: "Siluetra — Hapus latar foto, ekspor PNG transparan",
  description:
    "Hapus latar foto dengan Siluetra. Periksa hasil transparan dan ekspor PNG pada dimensi gambar asli.",
  applicationName: "Siluetra",
  ...(siteUrl() ? { alternates: { canonical: "/" } } : {}),
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Siluetra",
    title: "Siluetra — Subjek Anda. Tanpa latar.",
    description:
      "Hapus latar foto dan ekspor PNG transparan pada dimensi asli.",
  },
  twitter: { card: "summary_large_image" },
  robots: {
    index:
      process.env.VERCEL_ENV === "production" && Boolean(siteUrl()),
    follow:
      process.env.VERCEL_ENV === "production" && Boolean(siteUrl()),
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${space.variable} ${mono.variable} ${satoshi.variable}`}
    >
      <body className={satoshi.className}>{children}</body>
    </html>
  );
}