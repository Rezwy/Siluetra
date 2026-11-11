"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./workspace";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error("URL gambar kosong."));
      return;
    }
    const img = new Image();
    if (!src.startsWith("blob:") && !src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar tidak dapat dimuat."));
    img.src = src;
  });
}

export function useBrushController({
  originalUrl,
  resultUrl,
  active,
  onApply,
  onCancel,
}: {
  originalUrl: string;
  resultUrl: string;
  active: boolean;
  onApply: (blob: Blob) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalImgRef = useRef<HTMLImageElement | null>(null);
  const initialDataRef = useRef<ImageData | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);

  const [tool, setTool] = useState<"erase" | "restore">("erase");
  const [brushSize, setBrushSize] = useState(40);
  const [canUndo, setCanUndo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const isDrawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!active || !originalUrl || !resultUrl) return;

    let isMounted = true;

    async function init() {
      await Promise.resolve();
      if (!isMounted) return;
      setLoading(true);

      try {
        const [origImg, resImg] = await Promise.all([
          loadImage(originalUrl),
          loadImage(resultUrl),
        ]);

        if (!isMounted) return;

        // Berikan waktu satu frame jika elemen kanvas baru saja dirender
        let canvas = canvasRef.current;
        if (!canvas) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          canvas = canvasRef.current;
        }

        if (!canvas || !isMounted) {
          setLoading(false);
          return;
        }

        originalImgRef.current = origImg;
        canvas.width = origImg.naturalWidth;
        canvas.height = origImg.naturalHeight;

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          setLoading(false);
          return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(resImg, 0, 0, canvas.width, canvas.height);

        initialDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
        undoStackRef.current = [];
        setCanUndo(false);
        setLoading(false);
      } catch (err) {
        console.error("Gagal menginisialisasi kuas:", err);
        if (isMounted) setLoading(false);
      }
    }

    init();
    return () => {
      isMounted = false;
    };
  }, [active, originalUrl, resultUrl]);

  const pushUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const currentData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undoStackRef.current.push(currentData);
    if (undoStackRef.current.length > 8) {
      undoStackRef.current.shift();
    }
    setCanUndo(true);
  };

  const undo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const prev = undoStackRef.current.pop();
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
    setCanUndo(undoStackRef.current.length > 0);
  };

  const reset = () => {
    const canvas = canvasRef.current;
    if (!canvas || !initialDataRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    pushUndo();
    ctx.putImageData(initialDataRef.current, 0, 0);
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, scale: 1 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      scale: scaleX,
    };
  };

  const drawStroke = (x1: number, y1: number, x2: number, y2: number, scale: number) => {
    const canvas = canvasRef.current;
    const origImg = originalImgRef.current;
    if (!canvas || !origImg) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const actualWidth = brushSize * scale;

    ctx.save();
    if (tool === "erase") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.fillStyle = "rgba(0,0,0,1)";
      ctx.lineWidth = actualWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x2, y2, actualWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = "source-over";
      const pattern = ctx.createPattern(origImg, "no-repeat");
      if (pattern) {
        ctx.strokeStyle = pattern;
        ctx.fillStyle = pattern;
      } else {
        ctx.strokeStyle = "white";
        ctx.fillStyle = "white";
      }
      ctx.lineWidth = actualWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x2, y2, actualWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const updateCursorPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrapper = canvas.parentElement;
    const baseRect = wrapper ? wrapper.getBoundingClientRect() : canvas.getBoundingClientRect();
    setCursor({
      x: e.clientX - baseRect.left,
      y: e.clientY - baseRect.top,
      visible: true,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || applying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan
    }

    updateCursorPos(e);
    pushUndo();
    isDrawing.current = true;
    const { x, y, scale } = getCanvasCoords(e);
    lastPos.current = { x, y };
    drawStroke(x, y, x, y, scale);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursorPos(e);

    if (!isDrawing.current || !lastPos.current) return;
    const { x, y, scale } = getCanvasCoords(e);
    drawStroke(lastPos.current.x, lastPos.current.y, x, y, scale);
    lastPos.current = { x, y };
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursorPos(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawing.current = false;
    lastPos.current = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Abaikan
    }
  };

  const apply = () => {
    const canvas = canvasRef.current;
    if (!canvas || applying) return;
    setApplying(true);
    canvas.toBlob((blob) => {
      setApplying(false);
      if (blob) {
        onApply(blob);
      }
    }, "image/png");
  };

  const cancel = () => {
    onCancel();
  };

  return {
    canvasRef,
    tool,
    setTool,
    brushSize,
    setBrushSize,
    canUndo,
    undo,
    reset,
    apply,
    cancel,
    loading,
    applying,
    cursor,
    setCursor,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerEnter,
  };
}

export function BrushCanvas({
  canvasRef,
  backdrop,
  loading,
  tool,
  brushSize,
  cursor,
  setCursor,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  handlePointerEnter,
  t,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  backdrop: "checker" | "white" | "slate";
  loading: boolean;
  tool: "erase" | "restore";
  brushSize: number;
  cursor: { x: number; y: number; visible: boolean };
  setCursor: React.Dispatch<React.SetStateAction<{ x: number; y: number; visible: boolean }>>;
  handlePointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  handlePointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  handlePointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  handlePointerEnter?: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  t: (key: string) => string;
}) {
  return (
    <div
      className={`brush-canvas-wrapper backdrop-${backdrop}`}
      onPointerLeave={() => setCursor((c) => ({ ...c, visible: false }))}
    >
      <canvas
        ref={canvasRef}
        className="brush-interactive-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerEnter={handlePointerEnter}
      />

      {cursor.visible && (
        <div
          className={`brush-cursor-indicator ${tool === "erase" ? "is-erase" : "is-restore"}`}
          style={{
            left: cursor.x,
            top: cursor.y,
            width: brushSize,
            height: brushSize,
          }}
        />
      )}

      {loading && (
        <div className="brush-loading-overlay">
          <span className="mini-spinner" />
          <span>{t("Menyiapkan kuas resolusi penuh...")}</span>
        </div>
      )}
    </div>
  );
}

export function BrushToolbar({
  tool,
  setTool,
  brushSize,
  setBrushSize,
  canUndo,
  onUndo,
  onReset,
  onCancel,
  onApply,
  applying,
  loading,
  t,
}: {
  tool: "erase" | "restore";
  setTool: (tool: "erase" | "restore") => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  canUndo: boolean;
  onUndo: () => void;
  onReset: () => void;
  onCancel: () => void;
  onApply: () => void;
  applying: boolean;
  loading: boolean;
  t: (key: string) => string;
}) {
  return (
    <div className="brush-bottom-panel" role="toolbar" aria-label={t("Kontrol kuas")}>
      <div className="brush-panel-left">
        <div className="brush-tool-group">
          <button
            type="button"
            className={`brush-tool-btn ${tool === "erase" ? "active" : ""}`}
            onClick={() => setTool("erase")}
            title={t("Hapus (Jadikan transparan)")}
          >
            <Icon name="eraser" size={16} />
            <span>{t("Hapus")}</span>
          </button>
          <button
            type="button"
            className={`brush-tool-btn ${tool === "restore" ? "active" : ""}`}
            onClick={() => setTool("restore")}
            title={t("Pulihkan (Kembalikan gambar asli)")}
          >
            <Icon name="brush" size={16} />
            <span>{t("Pulihkan")}</span>
          </button>
        </div>

        <div className="brush-size-group">
          <span className="brush-size-label">{t("Ukuran")}</span>
          <input
            type="range"
            min={8}
            max={120}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label={t("Ukuran kuas")}
          />
          <output className="brush-size-val">{brushSize}px</output>
        </div>

        <div className="brush-history-group">
          <button
            type="button"
            className="brush-action-btn"
            onClick={onUndo}
            disabled={!canUndo}
            title={t("Urungkan")}
          >
            <Icon name="undo" size={15} />
            <span>{t("Urungkan")}</span>
          </button>
          <button
            type="button"
            className="brush-action-btn"
            onClick={onReset}
            title={t("Kembalikan ke awal")}
          >
            <span>{t("Reset")}</span>
          </button>
        </div>
      </div>

      <div className="brush-panel-right">
        <button
          type="button"
          className="brush-cancel-btn"
          onClick={onCancel}
          disabled={applying}
        >
          {t("Batal")}
        </button>
        <button
          type="button"
          className="brush-apply-btn"
          onClick={onApply}
          disabled={loading || applying}
        >
          {applying ? t("Menyimpan...") : t("Terapkan")}
        </button>
      </div>
    </div>
  );
}
