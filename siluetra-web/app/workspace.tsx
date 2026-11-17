"use client";
/* eslint-disable @next/next/no-img-element -- previews use local object URLs from user uploads */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { composePng } from "@/lib/compose-png";
import {
  composeStudio,
  isStudioActive,
  STUDIO_BACKGROUNDS,
  type StudioShadow,
} from "@/lib/studio-export";
import {
  imageHeaderSize,
  assertImageSize,
  MAX_FILE_BYTES,
} from "@/lib/image-limits";
import Link from "next/link";
import PublicAccount, { AccountAvatar, type AccountProfile } from "./public-account";
import { useLang } from "@/lib/i18n";
import { useBrushController, BrushCanvas, BrushToolbar } from "./brush-editor";
import { savePendingPhoto, takePendingPhoto } from "@/lib/pending-photo";

type Stage = "demo" | "selected" | "processing" | "complete" | "error";
type Backdrop = "checker" | "white" | "slate";
const demoOriginal = "/demo-before.jpg";
const demoResult = "/demo-after.png";

export function Icon({
  name,
  size = 18,
}: {
  name: "upload" | "download" | "sparkle" | "cutout" | "layers" | "loupe" | "lock" | "replace" | "check" | "grid" | "arrow" | "user" | "brush" | "eraser" | "undo";
  size?: number;
}) {
  const paths = {
    upload: (
      <>
        <path d="M12 16V4m0 0-4 4m4-4 4 4" />
        <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </>
    ),
    download: (
      <>
        <path d="M12 4v12m0 0 4-4m-4 4-4-4" />
        <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7L12 2Z" />
        <path d="m19 17 .5 1.5L21 19l-1.5.5L19 21l-.5-1.5L17 19l1.5-.5L19 17Z" />
      </>
    ),
    cutout: (
      <>
        <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
        <circle cx="12" cy="9.5" r="2.5" />
        <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />
      </>
    ),
    layers: (
      <>
        <rect x="4" y="4" width="11" height="11" rx="2" />
        <path d="M9 15v3a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-3" />
      </>
    ),
    loupe: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 4.5 4.5" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="11" width="16" height="9" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),
    replace: (
      <>
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    arrow: <path d="M5 12h14m0 0-5-5m5 5-5 5" />,
    brush: (
      <>
        <path d="m18 2 4 4-14 14H4v-4L18 2z" />
        <path d="m14.5 5.5 4 4" />
      </>
    ),
    eraser: (
      <>
        <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
        <path d="M22 21H7" />
        <path d="m5 11 9 9" />
      </>
    ),
    undo: (
      <>
        <path d="M3 7v6h6" />
        <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
      </>
    ),
    user: (
      <>
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
    img.src = src;
  });
}

function toBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("Gagal membuat berkas gambar.")),
      type,
      quality,
    ),
  );
}

async function getBase64(img: HTMLImageElement): Promise<string> {
  const scale = Math.min(
    1,
    1024 / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await toBlob(canvas, "image/jpeg", 0.85);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca gambar."));
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
}

export default function Workspace({
  publicAccess,
  publicConfigured,
  quotaLimits,
}: {
  publicAccess: boolean;
  publicConfigured: boolean;
  quotaLimits: { perAccount: number; global: number };
}) {
  const { lang, setLang, t } = useLang();
  const [authenticated, setAuthenticated] = useState(false);
  const [accountProfile, setAccountProfile] = useState<AccountProfile>({
    email: null,
    avatarUrl: null,
  });
  const [accessCode, setAccessCode] = useState("");
  const [accessMessage, setAccessMessage] = useState(
    publicAccess ? "" : "Masukkan kode undangan untuk mulai memproses.",
  );
  const [accessBusy, setAccessBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState(demoOriginal);
  const [resultUrl, setResultUrl] = useState(demoResult);
  const [stage, setStage] = useState<Stage>("demo");
  const [status, setStatus] = useState(
    "Contoh hasil — unggah foto Anda untuk mulai.",
  );
  const [dimensions, setDimensions] = useState("");
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [naturalSize, setNaturalSize] = useState({ width: 1024, height: 602 });
  const [usageRevision, setUsageRevision] = useState(0);
  const [split, setSplit] = useState(52);
  const [backdrop, setBackdrop] = useState<Backdrop>("checker");
  const [studioBg, setStudioBg] = useState<string>("transparent");
  const [studioCustom, setStudioCustom] = useState("#ffffff");
  const [studioShadow, setStudioShadow] = useState<StudioShadow>("none");
  const [studioIntensity, setStudioIntensity] = useState(0.5);
  const [studioRender, setStudioRender] = useState({ key: "", url: "" });
  const [brushMode, setBrushMode] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const dropDepth = useRef(0);
  const downloadLink = useRef<HTMLAnchorElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const imagePlaneRef = useRef<HTMLDivElement>(null);
  const originalObject = useRef<string | null>(null);
  const resultObject = useRef<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const imageVersion = useRef(0);

  const isDraggingSplit = useRef(false);
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const zoomRef = useRef<number | "fit">(zoom);
  const naturalSizeRef = useRef(naturalSize);
  const fileRef = useRef(file);
  const brushModeRef = useRef(brushMode);
  const pendingScrollRef = useRef<{ left: number; top: number } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    relX: number;
    relY: number;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const fitScaleFor = (
    frameEl: HTMLDivElement | null,
    size: { width: number; height: number },
    hasUserFile: boolean,
  ) => {
    const fw = frameEl?.clientWidth ?? 0;
    const fh = frameEl?.clientHeight ?? 0;
    if (!fw || !fh || !size.width || !size.height) return 1;
    return hasUserFile
      ? Math.min(fw / size.width, fh / size.height)
      : Math.max(fw / size.width, fh / size.height);
  };

  const fitScale = () => fitScaleFor(preview.current, naturalSize, Boolean(file));

  const applyZoom = (
    nextZoom: number | "fit",
    focalClientX?: number,
    focalClientY?: number,
    fixedRel?: { relX: number; relY: number },
  ) => {
    const frame = preview.current;
    const size = naturalSizeRef.current;
    const hasUserFile = Boolean(fileRef.current);
    if (!frame || !size.width || !size.height) {
      setZoom(nextZoom);
      return;
    }

    if (nextZoom === "fit") {
      pendingScrollRef.current = { left: 0, top: 0 };
      zoomRef.current = "fit";
      setZoom("fit");
      return;
    }

    const fit = fitScaleFor(frame, size, hasUserFile);
    const clamped = Math.max(Math.min(fit, 0.25), Math.min(4, nextZoom));
    const rect = frame.getBoundingClientRect();
    const targetX = focalClientX ?? rect.left + rect.width / 2;
    const targetY = focalClientY ?? rect.top + rect.height / 2;

    let relX = fixedRel?.relX ?? 0.5;
    let relY = fixedRel?.relY ?? 0.5;

    if (!fixedRel) {
      const cur = zoomRef.current;
      if (cur === "fit") {
        const dispW = size.width * fit;
        const dispH = size.height * fit;
        const imgLeft = rect.left + (frame.clientWidth - dispW) / 2;
        const imgTop = rect.top + (frame.clientHeight - dispH) / 2;
        relX = Math.max(0, Math.min(1, (targetX - imgLeft) / dispW));
        relY = Math.max(0, Math.min(1, (targetY - imgTop) / dispH));
      } else if (imagePlaneRef.current) {
        const planeRect = imagePlaneRef.current.getBoundingClientRect();
        if (planeRect.width > 0 && planeRect.height > 0) {
          relX = Math.max(0, Math.min(1, (targetX - planeRect.left) / planeRect.width));
          relY = Math.max(0, Math.min(1, (targetY - planeRect.top) / planeRect.height));
        }
      }
    }

    const nextW = size.width * clamped;
    const nextH = size.height * clamped;
    pendingScrollRef.current = {
      left: Math.max(0, relX * nextW - (targetX - rect.left)),
      top: Math.max(0, relY * nextH - (targetY - rect.top)),
    };
    zoomRef.current = clamped;
    setZoom(clamped);
  };

  const applyZoomRef = useRef(applyZoom);

  useLayoutEffect(() => {
    zoomRef.current = zoom;
    naturalSizeRef.current = naturalSize;
    fileRef.current = file;
    brushModeRef.current = brushMode;
    applyZoomRef.current = applyZoom;
    const pending = pendingScrollRef.current;
    if (pending && preview.current) {
      preview.current.scrollLeft = pending.left;
      preview.current.scrollTop = pending.top;
      pendingScrollRef.current = null;
    }
  });
  const brush = useBrushController({
    originalUrl,
    resultUrl,
    active: brushMode,
    onApply: (newBlob) => {
      const newUrl = URL.createObjectURL(newBlob);
      if (resultObject.current) URL.revokeObjectURL(resultObject.current);
      resultObject.current = newUrl;
      setResultUrl(newUrl);
      setBrushMode(false);
      setStatus(t("Koreksi kuas berhasil diterapkan."));
    },
    onCancel: () => setBrushMode(false),
  });

  useEffect(
    () => () => {
      activeRequest.current?.abort();
      if (originalObject.current) URL.revokeObjectURL(originalObject.current);
      if (resultObject.current) URL.revokeObjectURL(resultObject.current);
    },
    [],
  );

  useEffect(() => {
    if (publicAccess) return;
    const controller = new AbortController();
    fetch("/api/session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setAuthenticated(data.authenticated === true);
        if (data.authenticated === true) setAccessMessage("");
      })
      .catch(() => { });
    return () => controller.abort();
  }, [publicAccess]);

  useEffect(() => {
    if (stage !== "processing") return;
    const started = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    const el = preview.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const fit = fitScaleFor(el, naturalSizeRef.current, Boolean(fileRef.current));
      const cur = zoomRef.current === "fit" ? fit : zoomRef.current;
      const factor = Math.exp(-e.deltaY * 0.0025);
      const next = cur * factor;
      if (next <= fit * 1.03 && e.deltaY > 0) {
        applyZoomRef.current("fit");
      } else {
        applyZoomRef.current(Math.max(fit, Math.min(4, next)), e.clientX, e.clientY);
      }
    };

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (brushModeRef.current) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        isDraggingSplit.current = false;
        isPanning.current = false;
        lastTapRef.current = null;
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = getTouchDist(t1, t2);
        if (dist < 4) return;
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        const size = naturalSizeRef.current;
        const fit = fitScaleFor(el, size, Boolean(fileRef.current));
        const cur = zoomRef.current;
        const startZoom = cur === "fit" ? fit : cur;
        const rect = el.getBoundingClientRect();

        let relX = 0.5;
        let relY = 0.5;
        if (cur === "fit" && size.width && size.height) {
          const dispW = size.width * fit;
          const dispH = size.height * fit;
          const imgLeft = rect.left + (el.clientWidth - dispW) / 2;
          const imgTop = rect.top + (el.clientHeight - dispH) / 2;
          relX = Math.max(0, Math.min(1, (midX - imgLeft) / dispW));
          relY = Math.max(0, Math.min(1, (midY - imgTop) / dispH));
        } else if (imagePlaneRef.current) {
          const planeRect = imagePlaneRef.current.getBoundingClientRect();
          if (planeRect.width > 0 && planeRect.height > 0) {
            relX = Math.max(0, Math.min(1, (midX - planeRect.left) / planeRect.width));
            relY = Math.max(0, Math.min(1, (midY - planeRect.top) / planeRect.height));
          }
        }

        pinchRef.current = { startDist: dist, startZoom, relX, relY };
      } else if (e.touches.length === 1) {
        const target = e.target instanceof Element ? e.target : null;
        if (target?.closest(".split-line, .split-handle, button, a")) return;
        const now = Date.now();
        const t = e.touches[0];
        const prev = lastTapRef.current;
        if (
          prev &&
          now - prev.time < 300 &&
          Math.hypot(t.clientX - prev.x, t.clientY - prev.y) < 32
        ) {
          e.preventDefault();
          lastTapRef.current = null;
          if (zoomRef.current === "fit") {
            const fit = fitScaleFor(el, naturalSizeRef.current, Boolean(fileRef.current));
            applyZoomRef.current(Math.min(4, Math.max(1, fit * 2)), t.clientX, t.clientY);
          } else {
            applyZoomRef.current("fit");
          }
        } else {
          lastTapRef.current = { time: now, x: t.clientX, y: t.clientY };
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (brushModeRef.current) return;
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = getTouchDist(t1, t2);
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        const fit = fitScaleFor(el, naturalSizeRef.current, Boolean(fileRef.current));
        const rawZoom = pinchRef.current.startZoom * (dist / pinchRef.current.startDist);

        if (zoomRef.current === "fit" && rawZoom <= fit * 1.03) {
          return;
        }
        const next = Math.max(fit, Math.min(4, rawZoom));
        applyZoomRef.current(next, midX, midY, {
          relX: pinchRef.current.relX,
          relY: pinchRef.current.relY,
        });
      } else if (e.touches.length === 1 && lastTapRef.current) {
        const t = e.touches[0];
        if (Math.hypot(t.clientX - lastTapRef.current.x, t.clientY - lastTapRef.current.y) > 14) {
          lastTapRef.current = null;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2 && pinchRef.current) {
        pinchRef.current = null;
        const fit = fitScaleFor(el, naturalSizeRef.current, Boolean(fileRef.current));
        if (typeof zoomRef.current === "number" && zoomRef.current <= fit * 1.05) {
          applyZoomRef.current("fit");
        }
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    el.addEventListener("touchstart", handleTouchStart, { passive: false });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd);
    el.addEventListener("touchcancel", handleTouchEnd);
    return () => {
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAuthModal(false);
        setShowProfileModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccessBusy(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: accessCode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Tidak dapat masuk.");
      setAuthenticated(true);
      setAccessCode("");
      setAccessMessage("");
      setShowProfileModal(false);
    } catch (error) {
      setAccessMessage(
        error instanceof Error
          ? error.message
          : "Tidak dapat menghubungi layanan.",
      );
    } finally {
      setAccessBusy(false);
    }
  }

  async function signOut() {
    setAccessBusy(true);
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setAuthenticated(false);
      setAccessMessage("Anda sudah keluar.");
      setShowProfileModal(false);
    } catch {
      setAccessMessage("Gagal keluar. Coba lagi.");
    } finally {
      setAccessBusy(false);
    }
  }

  function cancelProcessing() {
    setUsageRevision((value) => value + 1);
    activeRequest.current?.abort();
    activeRequest.current = null;
    imageVersion.current++;
    setStage("selected");
    setStatus(
      "Permintaan dibatalkan. Proses di server mungkin masih berjalan dan tetap dihitung dalam kuota.",
    );
  }

  async function chooseFile(next: File) {
    if (activeRequest.current) {
      setStatus("Batalkan permintaan sebelum mengganti gambar.");
      return;
    }
    const version = ++imageVersion.current;
    setDimensions("");
    setFile(null);
    setStage("selected");
    setStatus("Memeriksa gambar...");
    let url: string | undefined;
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(next.type))
        throw new Error("Format belum didukung. Gunakan PNG, JPG, atau WEBP.");
      if (next.size > MAX_FILE_BYTES)
        throw new Error("Ukuran gambar melebihi 32 MB.");
      imageHeaderSize(
        new Uint8Array(await next.slice(0, 256 * 1024).arrayBuffer()),
        next.type,
      );
      if (version !== imageVersion.current) return;
      url = URL.createObjectURL(next);
      const img = await loadImage(url);
      assertImageSize(img.naturalWidth, img.naturalHeight);
      if (version !== imageVersion.current) return;
      if (originalObject.current) URL.revokeObjectURL(originalObject.current);
      if (resultObject.current) URL.revokeObjectURL(resultObject.current);
      originalObject.current = url;
      resultObject.current = null;
      setOriginalUrl(url);
      setResultUrl("");
      setBrushMode(false);
      setFile(next);
      setZoom("fit");
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      setDimensions(`${img.naturalWidth} × ${img.naturalHeight} px`);
      setStage("selected");
      setStatus("Gambar siap diproses.");
      setSplit(52);
    } catch (error) {
      if (version !== imageVersion.current) return;
      resetDemo();
      setStage("error");
      setStatus(
        error instanceof Error ? error.message : "Gambar tidak dapat dibuka.",
      );
    } finally {
      if (url && originalObject.current !== url) URL.revokeObjectURL(url);
    }
  }

  function selectFiles(files: FileList | null) {
    if (!files?.length) return;
    if (files.length > 1) {
      setStatus("Pilih satu gambar setiap kali unggah.");
      return;
    }
    void chooseFile(files[0]);
  }

  function resetDemo() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    imageVersion.current++;
    if (originalObject.current) URL.revokeObjectURL(originalObject.current);
    if (resultObject.current) URL.revokeObjectURL(resultObject.current);
    originalObject.current = null;
    resultObject.current = null;
    if (fileInput.current) fileInput.current.value = "";
    setFile(null);
    setOriginalUrl(demoOriginal);
    setResultUrl(demoResult);
    setBrushMode(false);
    setStage("demo");
    setZoom("fit");
    setNaturalSize({ width: 1024, height: 602 });
    setStatus("Contoh hasil — unggah foto Anda untuk mulai.");
    setDimensions("");
  }

  async function processImage() {
    if (!authenticated || !file || !dimensions || activeRequest.current) return;
    const controller = new AbortController();
    const version = imageVersion.current;
    activeRequest.current = controller;
    setElapsed(0);
    setStage("processing");
    setStatus("1/3 Menyiapkan gambar...");
    try {
      const original = await loadImage(originalUrl);
      const image_base64 = await getBase64(original);
      if (version !== imageVersion.current) return;

      await new Promise((resolve) => setTimeout(resolve, 350));
      if (version !== imageVersion.current) return;

      setStatus(
        "2/3 AI memproses pemisahan latar...",
      );
      const response = await fetch("/api/remove-background", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_base64 }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(190_000),
        ]),
      });
      if (response.status === 401) setAuthenticated(false);
      const data: {
        status?: string;
        message?: string;
        mask_base64?: string;
        mask_mime?: string;
        mask_channel?: string;
        retry_after?: number;
      } = await response.json();
      if (response.status === 429 && typeof data.retry_after === "number") {
        throw new Error(
          `${data.message || "Batas permintaan tercapai."} Coba lagi dalam sekitar ${Math.max(1, Math.ceil(data.retry_after / 60))} menit.`,
        );
      }
      if (version !== imageVersion.current) return;
      if (
        !response.ok ||
        data.status !== "success" ||
        !data.mask_base64 ||
        data.mask_mime !== "image/png" ||
        data.mask_channel !== "luminance"
      )
        throw new Error(data.message || "Hasil pemrosesan tidak valid.");

      setStatus("3/3 Menyusun hasil kualitas tinggi...");
      const mask = await loadImage(`data:image/png;base64,${data.mask_base64}`);
      if (version !== imageVersion.current) return;
      const inferenceScale = Math.min(
        1,
        1024 / Math.max(original.naturalWidth, original.naturalHeight),
      );
      if (
        mask.naturalWidth !==
        Math.max(1, Math.round(original.naturalWidth * inferenceScale)) ||
        mask.naturalHeight !==
        Math.max(1, Math.round(original.naturalHeight * inferenceScale))
      )
        throw new Error("Ukuran mask tidak cocok dengan gambar.");

      const blob = await composePng(original, mask, controller.signal);
      if (version !== imageVersion.current) return;

      await new Promise((resolve) => setTimeout(resolve, 450));
      if (version !== imageVersion.current) return;

      const url = URL.createObjectURL(blob);
      if (resultObject.current) URL.revokeObjectURL(resultObject.current);
      resultObject.current = url;
      setResultUrl(url);
      setStage("complete");
      setStatus(
        `Selesai! 100% resolusi asli (${original.naturalWidth} × ${original.naturalHeight} px) dipertahankan tanpa kompresi.`,
      );
    } catch (error) {
      if (version !== imageVersion.current || controller.signal.aborted) return;
      setStage("error");
      setStatus(
        error instanceof DOMException && error.name === "TimeoutError"
          ? "Waktu pemrosesan habis. Server sedang memuat kontainer atau antrean penuh, silakan coba lagi."
          : error instanceof Error
            ? error.message
            : "Pemrosesan gagal. Coba lagi.",
      );
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      setUsageRevision((value) => value + 1);
    }
  }

  useEffect(() => {
    if (stage === "complete") downloadLink.current?.focus();
  }, [stage]);

  useEffect(() => {
    const version = imageVersion.current;
    void takePendingPhoto()
      .then((photo) => {
        if (photo && version === imageVersion.current) void chooseFile(photo);
      })
      .catch(() => {
        setStatus("Pilih kembali foto Anda untuk melanjutkan.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasResult = stage === "demo" || stage === "complete";

  const studioColor =
    studioBg === "custom"
      ? studioCustom
      : (STUDIO_BACKGROUNDS.find((b) => b.id === studioBg)?.color ?? null);
  const studioActive =
    stage === "complete" &&
    isStudioActive({
      background: studioColor,
      shadow: studioShadow,
      intensity: studioIntensity,
    });
  const studioKey = `${studioColor}|${studioShadow}|${studioIntensity}`;
  const renderKey = `${resultUrl}|${studioKey}`;
  const studioUrl = studioRender.key === renderKey ? studioRender.url : "";

  // Render the studio version (background + shadow) fully in the browser.
  useEffect(() => {
    if (stage !== "complete" || !resultUrl || !studioActive) return;
    const controller = new AbortController();
    let created: string | null = null;
    const timer = setTimeout(async () => {
      try {
        const subject = await loadImage(resultUrl);
        const blob = await composeStudio(
          subject,
          {
            background: studioColor,
            shadow: studioShadow,
            intensity: studioIntensity,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        created = URL.createObjectURL(blob);
        setStudioRender({ key: renderKey, url: created });
      } catch {
        /* keep previous render; it is ignored when its key is stale */
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (created) {
        const old = created;
        setTimeout(() => URL.revokeObjectURL(old), 1000);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, resultUrl, studioActive, studioKey]);

  const exportUrl = studioActive && studioUrl ? studioUrl : resultUrl;
  const exportBase = file?.name.replace(/\.[^.]+$/, "") || "result";
  const exportName = studioActive
    ? `Siluetra_${exportBase}_studio.png`
    : `Siluetra_${exportBase}.png`;

  return (
    <div className="site-shell">
      <a className="skip-link" href="#workspace">
        {t("Lewati navigasi, ke ruang kerja")}
      </a>
      <header className="site-header">
        <a className="brand" href="#top" aria-label={t("Siluetra, kembali ke atas")}>
          <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <mask id="siluetra-brand-cut">
                <rect width="64" height="64" fill="white" />
                <path d="M12 41 53 23" stroke="black" strokeWidth="4" />
              </mask>
            </defs>
            <path
              fill="currentColor"
              mask="url(#siluetra-brand-cut)"
              d="M49 10H28C4 10 4 37 28 37h9c9 0 9 10 0 10H15v11h22c24 0 24-32 0-32h-9c-9 0-9-5 0-5h21Z"
            />
          </svg>
          <span>Siluetra</span>
        </a>
        <nav aria-label={t("Navigasi utama")}>
          <div className="lang-switch" role="group" aria-label="Language / Bahasa">
            <button type="button" aria-pressed={lang === "id"} onClick={() => setLang("id")}>IND</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>ENG</button>
          </div>
          <a href="#features">{t("Fitur")}</a>
          <a href="#showcase">{t("Pratinjau")}</a>
          {authenticated ? (
            <button
              type="button"
              className="nav-profile-btn"
              onClick={() => setShowProfileModal(true)}
              aria-label={t("Buka detail akun dan kuota")}
              title={
                accountProfile.email
                  ? `${t("Profil Akun")} (${accountProfile.email})`
                  : t("Profil Akun")
              }
            >
              <AccountAvatar
                avatarUrl={accountProfile.avatarUrl}
                email={accountProfile.email}
                fallback={<Icon name="user" size={19} />}
              />
            </button>
          ) : (
            <button
              type="button"
              className="nav-cta"
              onClick={() => setShowAuthModal(true)}
            >
              {t("Mulai")} <Icon name="arrow" size={15} />
            </button>
          )}
        </nav>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <p className="hero-kicker">
            <span className="alpha-mark" aria-hidden="true" />
            <span className="hero-kicker-tag">{t("PNG tanpa kompresi")}</span>
            <span className="hero-kicker-sep" aria-hidden="true" />
            <span>{publicAccess ? t("Akun Google gratis") : t("Beta terbatas")}</span>
          </p>
          <h1 id="hero-title">{t("Gambar Anda. Tanpa Latar.")}</h1>
          <p className="hero-description">
            {t("Hapus latar foto dan unduh PNG transparan pada dimensi aslinya. Pilih foto, hapus latar, lalu unduh hasilnya.")}
          </p>
        </section>

        <section
          className="workspace"
          id="workspace"
          tabIndex={-1}
          aria-label={t("Ruang kerja Siluetra")}
        >
          <div className="work-controls">
            <div className="upload-row" id="upload">
              <div
                className={`dropzone ${dropActive ? "drop-active" : ""}`}
                role="group"
                aria-label={t("Area unggah satu gambar")}
                aria-disabled={stage === "processing"}
                onDragEnter={(e) => {
                  e.preventDefault();
                  if (
                    e.dataTransfer.types.includes("Files") &&
                    stage !== "processing"
                  ) {
                    dropDepth.current++;
                    setDropActive(true);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect =
                    stage === "processing" ? "none" : "copy";
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  dropDepth.current = Math.max(0, dropDepth.current - 1);
                  if (!dropDepth.current) setDropActive(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dropDepth.current = 0;
                  setDropActive(false);
                  selectFiles(e.dataTransfer.files);
                }}
              >
                <span className="upload-icon">
                  <Icon name="upload" size={22} />
                </span>
                <div>
                  <strong>
                    {dropActive
                      ? t("Lepaskan gambar untuk diunggah")
                      : t("Tarik foto ke sini, atau") + " "}
                    <button
                      type="button"
                      disabled={stage === "processing"}
                      onClick={() => fileInput.current?.click()}
                    >
                      {t("Pilih foto")}
                    </button>
                  </strong>
                  <small id="upload-limits">{t("PNG, JPG, WEBP · Maks. 32 MB")}</small>
                </div>
                <details className="file-limits">
                  <summary>{t("Batas ukuran gambar")}</summary>
                  <p>
                    {t("Maksimal 12 megapiksel dan 8192 piksel per sisi. Satu foto setiap kali proses.")}
                  </p>
                </details>
                <input
                  ref={fileInput}
                  type="file"
                  tabIndex={-1}
                  accept="image/png,image/jpeg,image/webp"
                  aria-label={t("Pilih gambar")}
                  aria-describedby="upload-limits"
                  disabled={stage === "processing"}
                  onChange={(e) => {
                    selectFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
              <p className="upload-hint">
                {t("Foto dikirim untuk diproses saat Anda memilih")}{" "}
                <strong>{t("Hapus latar.")}</strong>{" "}
                <Link href="/privasi">{t("Cara foto Anda diproses")}</Link>
              </p>
            </div>

            <div className="workspace-top" hidden={!file}>
              <div className="file-summary">
                <div className="file-thumb">
                  <img src={originalUrl} alt="" draggable={false} />
                </div>
                <div className="file-copy">
                  <div className="file-name-row">
                    <strong>{file?.name ?? t("Pilih foto Anda")}</strong>
                    <span className="format-tag">
                      {file ? file.type.split("/")[1].toUpperCase() : "DEMO"}
                    </span>
                  </div>
                  <small>
                    {dimensions ||
                      (file ? t("Membaca dimensi...") : t("Belum ada foto dipilih"))}{" "}
                    {file &&
                      `· ${file.size < 104858 ? `${Math.round(file.size / 1024)} KB` : `${(file.size / 1048576).toFixed(1)} MB`}`}
                  </small>
                </div>
                {file && (
                  <button
                    type="button"
                    className="change-photo-btn"
                    disabled={stage === "processing"}
                    onClick={() => fileInput.current?.click()}
                  >
                    <Icon name="replace" size={15} />
                    <span>{t("Pilih foto lain")}</span>
                  </button>
                )}
              </div>
              <p className="export-spec">{t("PNG transparan · Dimensi asli")}</p>
            </div>

            <div
              className="workspace-actions"
              hidden={!file && stage !== "error"}
            >
              <button
                className="process-button"
                onClick={
                  authenticated
                    ? processImage
                    : () => setShowAuthModal(true)
                }
                disabled={
                  !file ||
                  !dimensions ||
                  stage === "processing"
                }
              >
                {!authenticated ? (
                  <>
                    <GoogleLogo size={18} />
                    {t("Masuk Google untuk Hapus Latar")}
                  </>
                ) : (
                  <>
                    <Icon name="cutout" size={19} />
                    {stage === "processing"
                      ? t("Memproses...")
                      : file
                        ? stage === "complete"
                          ? t("Proses ulang")
                          : t("Hapus latar")
                        : t("Unggah gambar untuk mulai")}
                  </>
                )}
              </button>
              {stage === "processing" && (
                <button
                  type="button"
                  className="text-button"
                  onClick={cancelProcessing}
                >
                  {t("Batalkan permintaan")}
                </button>
              )}
              <span
                className={`status-chip ${stage === "error" ? "status-error" : ""}`}
                role={stage === "error" ? "alert" : "status"}
                aria-atomic="true"
              >
                <span
                  className={
                    stage === "processing" ? "mini-spinner" : "status-dot"
                  }
                />
                {t(status)}
              </span>
              {stage === "processing" && (
                <span className="elapsed-time" aria-hidden="true">
                  {elapsed} {t("dtk")}
                </span>
              )}
            </div>

            <p className="processing-note" hidden={!file}>
              {t("Siluetra mempertahankan 100% resolusi piksel asli gambar tanpa kompresi otomatis seperti alat gratis lainnya. Proses kalkulasi membutuhkan beberapa detik lebih lama untuk ketajaman maksimal.")}{" "}
              <Link href="/privasi#hasil">{t("Pelajari pipeline lossless")}</Link>
            </p>

            <div className="delivery-row" hidden={stage !== "complete"}>
              <div className="delivery-note">
                <span className="delivery-icon">
                  <Icon name="check" size={17} />
                </span>
                <span>
                  {stage === "complete"
                    ? t("Latar berhasil dihapus")
                    : stage === "demo"
                      ? t("Contoh perbandingan")
                      : t("Ruang kerja gambar")}
                  <small>
                    {stage === "complete"
                      ? dimensions
                      : stage === "demo"
                        ? t("Geser pembatas untuk memeriksa tepi")
                        : t("PNG mempertahankan dimensi gambar asli")}
                  </small>
                </span>
              </div>
              <div className="delivery-buttons">
                {stage === "demo" ? (
                  <span className="demo-notice">{t("Contoh demo")}</span>
                ) : hasResult ? (
                  <a
                    ref={downloadLink}
                    className="download-button"
                    href={exportUrl}
                    download={exportName}
                  >
                    <Icon name="download" size={17} /> {studioActive ? t("Unduh PNG studio") : t("Unduh PNG dimensi asli")}
                  </a>
                ) : (
                  <button className="download-button disabled" disabled>
                    <Icon name="download" size={17} /> {t("Unduh PNG dimensi asli")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="preview-panel">
            {!file && (
              <div className="demo-heading">
                <h2>{t("Contoh sebelum dan sesudah")}</h2>
                <p>
                  {t("Geser pembatas untuk melihat hasil. Pilih foto Anda di panel unggah.")}
                </p>
              </div>
            )}

            <div
              className={`preview-frame ${file ? "user-image" : ""} ${zoom !== "fit" ? "zoomed" : ""}`}
              id="showcase"
              tabIndex={zoom !== "fit" ? 0 : undefined}
              aria-label={t("Pratinjau gambar")}
              aria-busy={stage === "processing"}
              ref={preview}
              onPointerDown={(e) => {
                if (
                  e.pointerType === "touch" ||
                  (e.target instanceof Element &&
                    e.target.closest(".split-line, .split-handle, button, a"))
                ) {
                  return;
                }
                if (zoom !== "fit" && preview.current) {
                  isPanning.current = true;
                  panStart.current = {
                    x: e.clientX,
                    y: e.clientY,
                    scrollLeft: preview.current.scrollLeft,
                    scrollTop: preview.current.scrollTop,
                  };
                  preview.current.setPointerCapture(e.pointerId);
                }
              }}
              onPointerMove={(e) => {
                if (isPanning.current && preview.current) {
                  const dx = e.clientX - panStart.current.x;
                  const dy = e.clientY - panStart.current.y;
                  preview.current.scrollLeft = panStart.current.scrollLeft - dx;
                  preview.current.scrollTop = panStart.current.scrollTop - dy;
                }
              }}
              onPointerUp={(e) => {
                if (isPanning.current && preview.current) {
                  isPanning.current = false;
                  try {
                    preview.current.releasePointerCapture(e.pointerId);
                  } catch { }
                }
              }}
              onPointerCancel={() => {
                isPanning.current = false;
              }}
              onDoubleClick={(e) => {
                if (brushMode) return;
                if (
                  e.target instanceof Element &&
                  e.target.closest(".split-line, .split-handle, button, a")
                ) {
                  return;
                }
                if (zoom === "fit") {
                  applyZoom(Math.min(4, Math.max(1, fitScale() * 2)), e.clientX, e.clientY);
                } else {
                  applyZoom("fit");
                }
              }}
            >
              <div
                ref={imagePlaneRef}
                className="image-plane"
                style={
                  zoom !== "fit" &&
                    naturalSize.width > 0 &&
                    naturalSize.height > 0
                    ? {
                      width: naturalSize.width * zoom,
                      height: naturalSize.height * zoom,
                    }
                    : undefined
                }
              >
                {brushMode && hasResult ? (
                  <BrushCanvas
                    canvasRef={brush.canvasRef}
                    backdrop={backdrop}
                    loading={brush.loading}
                    tool={brush.tool}
                    brushSize={brush.brushSize}
                    cursor={brush.cursor}
                    setCursor={brush.setCursor}
                    handlePointerDown={brush.handlePointerDown}
                    handlePointerMove={brush.handlePointerMove}
                    handlePointerUp={brush.handlePointerUp}
                    handlePointerEnter={brush.handlePointerEnter}
                    t={t}
                  />
                ) : (
                  <>
                <div className={`result-layer backdrop-${backdrop}`}>
                  {hasResult ? (
                    <img
                      className="result-image"
                      src={studioActive && studioUrl ? studioUrl : resultUrl}
                      alt={t("Gambar dengan latar belakang transparan")}
                    />
                  ) : (
                    <div className="preview-pending">
                      <Icon
                        name={stage === "processing" ? "cutout" : "upload"}
                        size={32}
                      />
                      <span>
                        {stage === "processing"
                          ? t("Memproses gambar Anda")
                          : t("Hasil transparan akan muncul di sini")}
                      </span>
                    </div>
                  )}
                </div>
                <div
                  className="original-layer"
                  style={{
                    clipPath: `inset(0 ${hasResult ? 100 - split : 0}% 0 0)`,
                  }}
                >
                  <img
                    src={originalUrl}
                    alt={t("Gambar sebelum latar dihapus")}
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                        setNaturalSize({
                          width: img.naturalWidth,
                          height: img.naturalHeight,
                        });
                      }
                    }}
                  />
                </div>
                {stage === "processing" && (
                  <div className="processing-cover" aria-hidden="true">
                    <span className="mini-spinner" />
                    <span>{t(status)}</span>
                    <small style={{ opacity: 0.8 }}>
                      {t("Waktu berjalan:")} {elapsed} {t("dtk")}
                    </small>
                  </div>
                )}
                <span className="preview-label label-original">
                  <span className="label-dot gray" />
                  {t("Asli")}
                </span>
                <span className="preview-label label-result">
                  <span className="label-dot green" />
                  {hasResult ? t("PNG transparan") : t("Pratinjau hasil")}
                </span>
                {hasResult && (
                  <div
                    className="split-line"
                    style={{ left: `${split}%` }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      isDraggingSplit.current = true;
                      (e.currentTarget as HTMLElement).setPointerCapture(
                        e.pointerId,
                      );
                    }}
                    onPointerMove={(e) => {
                      if (!isDraggingSplit.current) return;
                      const plane = imagePlaneRef.current || preview.current;
                      if (!plane) return;
                      const rect = plane.getBoundingClientRect();
                      const pct = ((e.clientX - rect.left) / rect.width) * 100;
                      setSplit(Math.max(0, Math.min(100, pct)));
                    }}
                    onPointerUp={(e) => {
                      isDraggingSplit.current = false;
                      try {
                        (e.currentTarget as HTMLElement).releasePointerCapture(
                          e.pointerId,
                        );
                      } catch { }
                    }}
                    onPointerCancel={() => {
                      isDraggingSplit.current = false;
                    }}
                  >
                    <span className="split-handle" aria-hidden="true">
                      ↔
                    </span>
                  </div>
                )}
                  </>
                )}
              </div>
            </div>

            {brushMode && hasResult && (
              <BrushToolbar
                tool={brush.tool}
                setTool={brush.setTool}
                brushSize={brush.brushSize}
                setBrushSize={brush.setBrushSize}
                canUndo={brush.canUndo}
                onUndo={brush.undo}
                onReset={brush.reset}
                onCancel={brush.cancel}
                onApply={brush.apply}
                applying={brush.applying}
                loading={brush.loading}
                t={t}
              />
            )}
            <div className="preview-tools">
              {(file || zoom !== "fit") && (
                <div
                  className="zoom-tools"
                  role="group"
                  aria-label={t("Pembesaran gambar")}
                >
                  <button
                    type="button"
                    aria-pressed={zoom === "fit"}
                    onClick={() => applyZoom("fit")}
                  >
                    {t("Pas ke layar")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={zoom === 1}
                    onClick={() => applyZoom(1)}
                  >
                    100%
                  </button>
                  <button
                    type="button"
                    aria-label={t("Perbesar gambar")}
                    onClick={() => {
                      const cur = zoom === "fit" ? fitScale() : zoom;
                      applyZoom(Math.min(4, cur + 0.25));
                    }}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label={t("Perkecil gambar")}
                    onClick={() => {
                      const fit = fitScale();
                      const cur = zoom === "fit" ? fit : zoom;
                      const next = cur - 0.25;
                      applyZoom(next <= fit * 1.05 ? "fit" : next);
                    }}
                  >
                    −
                  </button>
                </div>
              )}
              <div
                className="canvas-toolbar"
                onPointerDown={(e) => e.stopPropagation()}
                role="group"
                aria-label={t("Latar pratinjau")}
              >
                <span>{t("Latar pratinjau")}</span>
                <button
                  type="button"
                  className={`swatch swatch-checker ${backdrop === "checker" ? "selected" : ""}`}
                  onClick={() => setBackdrop("checker")}
                  aria-label={t("Latar kotak transparan")}
                  aria-pressed={backdrop === "checker"}
                >
                  <Icon name="grid" size={13} />
                </button>
                <button
                  type="button"
                  className={`swatch swatch-white ${backdrop === "white" ? "selected" : ""}`}
                  onClick={() => setBackdrop("white")}
                  aria-label={t("Latar putih")}
                  aria-pressed={backdrop === "white"}
                />
                <button
                  type="button"
                  className={`swatch swatch-slate ${backdrop === "slate" ? "selected" : ""}`}
                  onClick={() => setBackdrop("slate")}
                  aria-label={t("Latar gelap")}
                  aria-pressed={backdrop === "slate"}
                />
              </div>
            </div>
            <div className="studio-panel" hidden={stage !== "complete"}>
              <div className="studio-head">
                <span className="studio-title">
                  <span className="studio-title-icon" aria-hidden="true">
                    <Icon name="layers" size={14} />
                  </span>
                  {t("Studio Siluetra")}
                </span>
                <span className="studio-badge">
                  <Icon name="lock" size={11} />
                  <span>{t("Di perangkat Anda")}</span>
                </span>
              </div>
              <div className="studio-body">
                <div className="studio-group" role="group" aria-label={t("Warna latar")}>
                  <span className="studio-label">{t("Latar")}</span>
                  <div className="studio-swatches">
                    {STUDIO_BACKGROUNDS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        title={t(b.label)}
                        aria-label={`${t("Latar")} ${t(b.label)}`}
                        aria-pressed={studioBg === b.id}
                        className={`studio-swatch ${b.color ? "" : "is-clear"} ${studioBg === b.id ? "selected" : ""}`}
                        style={b.color ? { background: b.color } : undefined}
                        onClick={() => setStudioBg(b.id)}
                      >
                        {studioBg === b.id && <Icon name="check" size={13} />}
                      </button>
                    ))}
                    <label
                      className={`studio-swatch studio-custom ${studioBg === "custom" ? "selected" : ""}`}
                      style={studioBg === "custom" ? { background: studioCustom } : undefined}
                      title={t("Warna kustom")}
                    >
                      <input
                        type="color"
                        aria-label={t("Warna latar kustom")}
                        value={studioCustom}
                        onChange={(e) => {
                          setStudioCustom(e.target.value);
                          setStudioBg("custom");
                        }}
                      />
                      <span aria-hidden="true">+</span>
                    </label>
                  </div>
                </div>
                <div className="studio-group" role="group" aria-label={t("Bayangan")}>
                  <span className="studio-label">{t("Bayangan")}</span>
                  <div className="studio-seg">
                    {(
                      [
                        ["none", "Tanpa"],
                        ["contact", "Kontak"],
                        ["drop", "Drop"],
                        ["both", "Keduanya"],
                      ] as [StudioShadow, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={studioShadow === id}
                        onClick={() => setStudioShadow(id)}
                      >
                        {t(label)}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="studio-group studio-range">
                  <span className="studio-label">{t("Intensitas")}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={studioIntensity}
                    disabled={studioShadow === "none"}
                    onChange={(e) => setStudioIntensity(Number(e.target.value))}
                  />
                  <output>{Math.round(studioIntensity * 100)}%</output>
                </label>
              </div>
            </div>

            {stage === "complete" && (
              <div className="studio-brush-action">
                <button
                  type="button"
                  className={`studio-brush-toggle-btn ${brushMode ? "active" : ""}`}
                  onClick={() => setBrushMode((v) => !v)}
                  title={t("Koreksi manual dengan kuas hapus atau pulihkan")}
                >
                  <Icon name={brushMode ? "check" : "brush"} size={16} />
                  <span>{brushMode ? t("Tutup Kuas") : t("Koreksi Kuas (Hapus/Pulihkan)")}</span>
                </button>
              </div>
            )}
            <p className="preview-help">
              {t("Latar ini hanya untuk pratinjau. Unduhan tetap PNG transparan.")}
              {zoom !== "fit" && " " + t("Seret gambar untuk memeriksa detail.")}
            </p>
          </div>
        </section>

        <section
          className="features"
          id="features"
          aria-label={t("Keunggulan Siluetra")}
        >
          <article>
            <span className="feature-glyph" aria-hidden="true">
              <Icon name="loupe" />
            </span>
            <h2>{t("Periksa detail tepi")}</h2>
            <p>
              {t("Periksa rambut dan detail kecil pada hasil. Kualitas dapat berbeda untuk setiap foto.")}
            </p>
            <span className="feature-foot">{t("Hasil perlu diperiksa")}</span>
          </article>
          <article>
            <span className="feature-glyph" aria-hidden="true">
              <Icon name="grid" />
            </span>
            <h2>{t("Transparansi PNG")}</h2>
            <p>
              {t("Bandingkan hasil pada latar kotak, putih, atau gelap sebelum mengunduh.")}
            </p>
            <span className="feature-foot">{t("Siap diunduh sebagai PNG")}</span>
          </article>
          <article>
            <span className="feature-glyph" aria-hidden="true">
              <Icon name="download" />
            </span>
            <h2>{t("Ekspor dimensi asli")}</h2>
            <p>{t("Ukuran gambar asli dipertahankan saat Anda mengunduh hasil.")}</p>
            <span className="feature-foot">{t("Dimensi asli dipertahankan")}</span>
          </article>
        </section>
      </main>

      <footer className="site-footer">
        <span>© Siluetra</span>
        <Link href="/privasi">{t("Privasi & bantuan")}</Link>
        <span>{t("Ruang untuk gambar Anda.")}</span>
        <a href="#top">{t("Kembali ke atas ↑")}</a>
      </footer>

      {/* POPUP MODAL LOGIN GOOGLE (KETIKA BELUM LOGIN) */}
      <div
        className="auth-modal-overlay"
        style={{ display: showAuthModal && !authenticated ? "flex" : "none" }}
        onClick={() => setShowAuthModal(false)}
        role="dialog"
        aria-modal="true"
      >
        <div className="auth-modal-card" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="auth-modal-close"
            onClick={() => setShowAuthModal(false)}
            aria-label={t("Tutup popup")}
          >
            ✕
          </button>
          <div className="auth-modal-badge">
            <GoogleLogo size={24} />
          </div>
          <h3>{t("Masuk ke Siluetra")}</h3>
          <p>
            {t("Gunakan akun Google Anda untuk mendapatkan kuota 10 percobaan setiap 24 jam dengan hasil resolusi penuh.")}
          </p>

          {/* Form POST langsung tanpa mengandalkan tombol tersembunyi */}
          <form
            action="/api/auth/google"
            method="POST"
            onSubmit={async () => {
              if (file) await savePendingPhoto(file);
            }}
          >
            <button type="submit" className="google-popup-btn">
              <GoogleLogo size={18} />
              <span>{t("Masuk dengan Google")}</span>
            </button>
          </form>

          <div className="auth-modal-footer">
            {t("Gratis · Tanpa kartu kredit · Pemrosesan aman")}
          </div>
        </div>
      </div>

      {/* POPUP MODAL DETAIL PROFIL & KUOTA (KETIKA SUDAH LOGIN) */}
      <div
        className="profile-modal-overlay"
        style={{ display: showProfileModal ? "flex" : "none" }}
        onClick={() => setShowProfileModal(false)}
        role="dialog"
        aria-modal="true"
      >
        <div className="profile-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="profile-modal-header">
            <div className="profile-header-title">
              <span className="profile-avatar-large">
                <Icon name="user" size={20} />
              </span>
              <div>
                <h3>{t("Profil Akun")}</h3>
                <p>{t("Status sesi dan kuota pemrosesan")}</p>
              </div>
            </div>
            <button
              type="button"
              className="auth-modal-close"
              onClick={() => setShowProfileModal(false)}
              aria-label={t("Tutup profil")}
            >
              ✕
            </button>
          </div>

          {/* Kontainer Komponen PublicAccount */}
          <div id="modal-account-container" className="profile-modal-body">
            {publicAccess ? (
              publicConfigured ? (
                <PublicAccount
                  onAuthChange={(signedIn, profile) => {
                    setAuthenticated(signedIn);
                    setAccountProfile(
                      signedIn
                        ? (profile ?? { email: null, avatarUrl: null })
                        : { email: null, avatarUrl: null },
                    );
                    // Tutup modal profil secara instan jika pengguna logout
                    if (!signedIn) {
                      setShowProfileModal(false);
                    }
                  }}
                  quotaLimits={quotaLimits}
                  processing={stage === "processing"}
                  revision={usageRevision}
                  beforeSignIn={async () => {
                    if (file) await savePendingPhoto(file);
                  }}
                />
              ) : (
                <div>
                  <h3>{t("Pemrosesan belum tersedia")}</h3>
                  <p>{t("Konfigurasi login Google belum lengkap.")}</p>
                </div>
              )
            ) : (
              <div>
                <h3>{t("Akses beta terbatas")}</h3>
                {authenticated ? (
                  <div className="access-session">
                    <span>{t("Akses aktif")}</span>
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={accessBusy || stage === "processing"}
                    >
                      {t("Keluar")}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={signIn}>
                    <input
                      type="password"
                      value={accessCode}
                      placeholder={t("Kode akses")}
                      onChange={(e) => setAccessCode(e.target.value)}
                    />
                    <button disabled={accessBusy}>{t("Masuk")}</button>
                  </form>
                )}
              </div>
            )}
          </div>

          {authenticated && (
            <div className="profile-modal-actions">
              <button
                type="button"
                className="switch-account-btn"
                onClick={async () => {
                  if (file) await savePendingPhoto(file);

                  // 1. Bersihkan sesi lokal/cookie akun lama terlebih dahulu
                  await signOut();

                  // 2. Arahkan ke Google OAuth dengan prompt pemilih akun
                  window.location.href = "/api/auth/google?prompt=select_account";
                }}
              >
                <GoogleLogo size={16} />
                <span>{t("Ganti Akun Google")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
