import { ImageResponse } from "next/og";

export const alt = "Siluetra — Gambar Anda. Tanpa latar.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OpenGraphImage() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", background: "#faf9fc", display: "flex", flexDirection: "column", padding: "76px", color: "#20212a", fontFamily: "sans-serif" }}>
    <div style={{ display: "flex", color: "#554a8d", fontSize: 32 }}>Siluetra</div>
    <div style={{ display: "flex", fontSize: 88, fontWeight: 700, letterSpacing: "-4px", marginTop: 70 }}>Gambar Anda. Tanpa latar.</div>
    <div style={{ display: "flex", fontSize: 28, marginTop: 30, color: "#62606d" }}>Hapus latar foto. Ekspor PNG transparan.</div>
    <div style={{ display: "flex", fontSize: 22, marginTop: "auto", color: "#554a8d" }}>Ruang kerja gambar · Beta terbatas</div>
  </div>, size);
}
