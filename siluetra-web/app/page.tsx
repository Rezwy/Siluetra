"use client";
/* eslint-disable @next/next/no-img-element -- previews use local object URLs from user uploads */

import { useEffect, useRef, useState } from "react";
import { applyAlphaMask } from "@/lib/alpha-mask";

type Stage = "demo" | "selected" | "processing" | "complete" | "error";
type Backdrop = "checker" | "white" | "slate";
const demoOriginal = "/stitch-sample-3.jpg";
const demoResult = "/demo-cutout.png";

function Icon({ name, size = 18 }: { name: "upload" | "download" | "sparkle" | "check" | "grid" | "arrow"; size?: number }) {
  const paths = {
    upload: <><path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></>,
    download: <><path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/></>,
    sparkle: <><path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7L12 2Z"/><path d="m19 17 .5 1.5L21 19l-1.5.5L19 21l-.5-1.5L17 19l1.5-.5L19 17Z"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    arrow: <path d="M5 12h14m0 0-5-5m5 5-5 5"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
    img.src = src;
  });
}
function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Gagal membuat berkas gambar.")), type, quality));
}
async function getBase64(img: HTMLImageElement): Promise<string> {
  const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await toBlob(canvas, "image/jpeg", .85);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca gambar."));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState(demoOriginal);
  const [resultUrl, setResultUrl] = useState(demoResult);
  const [stage, setStage] = useState<Stage>("demo");
  const [status, setStatus] = useState("Contoh hasil — unggah foto Anda untuk mulai.");
  const [dimensions, setDimensions] = useState("");
  const [split, setSplit] = useState(52);
  const [backdrop, setBackdrop] = useState<Backdrop>("checker");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const originalObject = useRef<string | null>(null);
  const resultObject = useRef<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const imageVersion = useRef(0);
  useEffect(() => () => {
    activeRequest.current?.abort();
    if (originalObject.current) URL.revokeObjectURL(originalObject.current);
    if (resultObject.current) URL.revokeObjectURL(resultObject.current);
  }, []);

  function chooseFile(next: File) {
    if (activeRequest.current) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(next.type)) {
      setStage("error"); setStatus("Format belum didukung. Gunakan PNG, JPG, atau WEBP."); return;
    }
    if (next.size > 64 * 1024 * 1024) {
      setStage("error"); setStatus("Ukuran gambar melebihi 64 MB."); return;
    }
    if (originalObject.current) URL.revokeObjectURL(originalObject.current);
    if (resultObject.current) URL.revokeObjectURL(resultObject.current);
    const url = URL.createObjectURL(next);
    const version = ++imageVersion.current;
    originalObject.current = url; resultObject.current = null;
    setOriginalUrl(url); setResultUrl(""); setFile(next); setDimensions("");
    setStage("selected"); setStatus("Gambar siap diproses."); setSplit(52);
    loadImage(url).then(img => {
      if (version !== imageVersion.current) return;
      if (img.naturalWidth * img.naturalHeight > 40_000_000) {
        setFile(null); setStage("error"); setStatus("Gambar melebihi 40 megapiksel. Pilih gambar yang lebih kecil."); return;
      }
      setDimensions(`${img.naturalWidth} × ${img.naturalHeight} px`);
    }).catch(() => {
      if (version !== imageVersion.current) return;
      setFile(null);
      setStage("error"); setStatus("Gambar tidak dapat dibuka. Pilih berkas lain.");
    });
  }
  function resetDemo() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    imageVersion.current++;
    if (originalObject.current) URL.revokeObjectURL(originalObject.current);
    if (resultObject.current) URL.revokeObjectURL(resultObject.current);
    originalObject.current = null; resultObject.current = null;
    if (fileInput.current) fileInput.current.value = "";
    setFile(null); setOriginalUrl(demoOriginal); setResultUrl(demoResult);
    setStage("demo"); setStatus("Contoh hasil — unggah foto Anda untuk mulai."); setDimensions("");
  }
  async function processImage() {
    if (!file || !dimensions || activeRequest.current) return;
    const controller = new AbortController();
    const version = imageVersion.current;
    activeRequest.current = controller;
    setStage("processing"); setStatus("Menyiapkan gambar...");
    try {
      const original = await loadImage(originalUrl);
      const image_base64 = await getBase64(original);
      if (version !== imageVersion.current) return;
      setStatus("Memisahkan subjek dari latar. Permintaan pertama dapat lebih lama.");
      const response = await fetch("/api/remove-background", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_base64 }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(190_000)]),
      });
      const data: { status?: string; message?: string; mask_base64?: string; mask_mime?: string; mask_channel?: string } = await response.json();
      if (version !== imageVersion.current) return;
      if (!response.ok || data.status !== "success" || !data.mask_base64 || data.mask_mime !== "image/png" || data.mask_channel !== "luminance") throw new Error(data.message || "Hasil pemrosesan tidak valid.");
      setStatus("Menyusun PNG resolusi penuh...");
      const mask = await loadImage(`data:image/png;base64,${data.mask_base64}`);
      if (version !== imageVersion.current) return;
      const inferenceScale = Math.min(1, 1024 / Math.max(original.naturalWidth, original.naturalHeight));
      if (mask.naturalWidth !== Math.max(1, Math.round(original.naturalWidth * inferenceScale)) ||
          mask.naturalHeight !== Math.max(1, Math.round(original.naturalHeight * inferenceScale))) throw new Error("Ukuran mask tidak cocok dengan gambar.");
      const canvas = document.createElement("canvas");
      canvas.width = original.naturalWidth; canvas.height = original.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas tidak tersedia.");
      ctx.drawImage(original, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = canvas.width; maskCanvas.height = canvas.height;
      const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
      if (!maskCtx) throw new Error("Mask tidak dapat diproses.");
      maskCtx.drawImage(mask, 0, 0, canvas.width, canvas.height);
      const alpha = maskCtx.getImageData(0, 0, canvas.width, canvas.height).data;
      applyAlphaMask(pixels.data, alpha);
      ctx.putImageData(pixels, 0, 0);
      const blob = await toBlob(canvas, "image/png");
      if (version !== imageVersion.current) return;
      const url = URL.createObjectURL(blob);
      if (resultObject.current) URL.revokeObjectURL(resultObject.current);
      resultObject.current = url; setResultUrl(url); setStage("complete");
      setStatus(`Selesai. PNG ${canvas.width} × ${canvas.height} px siap diunduh.`);
    } catch (error) {
      if (version !== imageVersion.current || controller.signal.aborted) return;
      setStage("error"); setStatus(error instanceof DOMException && error.name === "TimeoutError" ? "Pemrosesan terlalu lama. Silakan coba lagi." : error instanceof Error ? error.message : "Pemrosesan gagal. Coba lagi.");
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }
  function updateSplit(x: number) {
    if (!preview.current) return;
    const rect = preview.current.getBoundingClientRect();
    setSplit(Math.max(2, Math.min(98, (x - rect.left) / rect.width * 100)));
  }
  const hasResult = stage === "demo" || stage === "complete";
  return <div className="site-shell">
    <header className="site-header">
      <a className="brand" href="#top" aria-label="Siluetra, kembali ke atas"><span className="brand-mark"><span/><span/></span><span>Siluetra</span></a>
      <nav aria-label="Navigasi utama"><a href="#features">Features</a><a href="#api">API</a><a href="#showcase">Showcase</a><a className="nav-cta" href="#workspace">Get Started <Icon name="arrow" size={15}/></a></nav>
    </header>
    <main id="top">
      <section className="hero" aria-labelledby="hero-title">
        <p className="hero-kicker"><span className="live-dot"/> Creative image workspace</p>
        <h1 id="hero-title">Every detail, beautifully<br className="desktop-break"/> separated.</h1>
        <p className="hero-description">Siluetra removes image backgrounds while preserving fine edges, flyaway hair, and delicate materials at full resolution.</p>
      </section>
      <section className="workspace" id="workspace" aria-label="Ruang kerja Siluetra">
        <div className="workspace-top">
          <div className="file-summary">
            <div className="file-thumb"><img src={originalUrl} alt="Pratinjau gambar asli"/></div>
            <div className="file-copy"><div className="file-name-row"><strong>{file?.name ?? "ceramic_studio_demo.jpg"}</strong><span className="format-tag">{file ? file.type.split("/")[1].toUpperCase() : "DEMO"}</span></div><small>{dimensions || (file ? "Membaca dimensi..." : "Contoh interaktif")} {file && `· ${file.size < 104858 ? `${Math.round(file.size / 1024)} KB` : `${(file.size / 1048576).toFixed(1)} MB`}`}</small></div>
            {file && <button className="text-button" onClick={resetDemo}>Change ×</button>}
          </div>
          <div className="mode-tabs" aria-label="Kualitas ekspor"><span className="mode-active">Standard Matte</span><span>Fine edges</span><span>Full resolution</span></div>
        </div>
        <div className="workspace-actions">
          <button className="process-button" onClick={processImage} disabled={!file || !dimensions || stage === "processing"}><Icon name="sparkle" size={17}/>{stage === "processing" ? "Processing..." : file ? stage === "complete" ? "Reprocess image" : "Remove background" : "Upload an image to begin"}</button>
          <span className={`status-chip ${stage === "error" ? "status-error" : ""}`} role="status"><span className={stage === "processing" ? "mini-spinner" : "status-dot"}/>{status}</span>
        </div>
        <div className={`preview-frame ${file ? "user-image" : ""}`} id="showcase" ref={preview} onPointerDown={e => { if (hasResult && !(e.target instanceof HTMLButtonElement)) { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); updateSplit(e.clientX); } }} onPointerMove={e => { if (dragging) updateSplit(e.clientX); }} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)}>
          <div className={`result-layer backdrop-${backdrop}`}>{hasResult ? <img className="result-image" src={resultUrl} alt="Gambar dengan latar belakang transparan"/> : <div className="preview-pending"><Icon name={stage === "processing" ? "sparkle" : "upload"} size={32}/><span>{stage === "processing" ? "Memproses gambar Anda" : "Hasil transparan akan muncul di sini"}</span></div>}</div>
          <div className="original-layer" style={{ clipPath: `inset(0 ${hasResult ? 100 - split : 0}% 0 0)` }}><img src={originalUrl} alt="Gambar sebelum latar dihapus"/></div>
          {stage === "processing" && <div className="processing-cover"><span className="mini-spinner"/>Memproses gambar Anda...</div>}
          <span className="preview-label label-original"><span className="label-dot gray"/>Original</span>
          <span className="preview-label label-result"><span className="label-dot green"/>{hasResult ? "Transparent PNG" : "Result preview"}</span>
          {hasResult && <><div className="split-line" style={{ left: `${split}%` }}><span className="split-handle">↔</span></div><input className="split-range" type="range" min="2" max="98" value={Math.round(split)} onChange={e => setSplit(Number(e.target.value))} aria-label="Geser perbandingan sebelum dan sesudah"/></>}
          <div className="canvas-toolbar" onPointerDown={e => e.stopPropagation()} aria-label="Latar pratinjau"><span>Preview on</span><button type="button" className={`swatch swatch-checker ${backdrop === "checker" ? "selected" : ""}`} onClick={() => setBackdrop("checker")} aria-label="Latar kotak transparan" aria-pressed={backdrop === "checker"}><Icon name="grid" size={13}/></button><button type="button" className={`swatch swatch-white ${backdrop === "white" ? "selected" : ""}`} onClick={() => setBackdrop("white")} aria-label="Latar putih" aria-pressed={backdrop === "white"}/><button type="button" className={`swatch swatch-slate ${backdrop === "slate" ? "selected" : ""}`} onClick={() => setBackdrop("slate")} aria-label="Latar gelap" aria-pressed={backdrop === "slate"}/></div>
        </div>
        <div className="delivery-row"><div className="delivery-note"><span className="delivery-icon"><Icon name="check" size={17}/></span><span>{stage === "complete" ? "Background removed" : stage === "demo" ? "Live comparison preview" : "Ready for processing"}<small>{stage === "complete" ? dimensions : stage === "demo" ? "Drag the divider to inspect the edge" : "PNG output preserves the original dimensions"}</small></span></div><div className="delivery-buttons">{stage === "demo" ? <span className="demo-notice">Sample preview</span> : hasResult ? <a className="download-button" href={resultUrl} download={`Siluetra_${file?.name.replace(/\.[^.]+$/, "") || "result"}.png`}><Icon name="download" size={17}/> Download full-resolution PNG</a> : <button className="download-button disabled" disabled><Icon name="download" size={17}/> Download full-resolution PNG</button>}</div></div>
        <div className="upload-row"><div className="dropzone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const next = e.dataTransfer.files[0]; if (next) chooseFile(next); }}><span className="upload-icon"><Icon name="upload" size={22}/></span><div><strong>Drag & drop an image here, or <button type="button" onClick={() => fileInput.current?.click()}>browse</button></strong><small>PNG, JPG, WEBP · Up to 64 MB</small></div><input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Pilih gambar" onChange={e => { const next = e.target.files?.[0]; if (next) chooseFile(next); }}/></div><p className="upload-hint">Your image is processed only when you choose <strong>Remove background.</strong></p></div>
      </section>
      <section className="features" id="features" aria-label="Keunggulan Siluetra"><article><span className="feature-glyph">✳</span><h2>Fine-edge clarity</h2><p>Keep small details visible around hair, fabric, and product contours.</p><span className="feature-foot">Precise alpha edges</span></article><article><span className="feature-glyph">◐</span><h2>True transparency</h2><p>Inspect the cutout on a checkerboard, white, or dark background.</p><span className="feature-foot">PNG with alpha channel</span></article><article id="api"><span className="feature-glyph">⌘</span><h2>Full-size export</h2><p>Compose the final mask against your original image dimensions.</p><span className="feature-foot">Original resolution</span></article></section>
    </main>
    <footer className="site-footer"><span>© Siluetra</span><span>Made for the details that matter.</span><a href="#top">Back to top ↑</a></footer>
  </div>;
}
