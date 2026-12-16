"use client";

import { useRef, useState, type PointerEvent } from "react";

/**
 * Draw a signature with a mouse, a finger or a pen. Saves a PNG on a white background, so it prints
 * clearly on prescriptions.
 */
export default function SignaturePad({ onSave, saving = false }: { onSave: (dataUrl: string) => void; saving?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);

  const context = () => canvasRef.current?.getContext("2d") ?? null;

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
  };

  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = context();
    if (!drawing.current || !ctx || !last.current) return;
    const next = point(e);
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    last.current = next;
    setHasInk(true);
  };

  const onUp = () => {
    drawing.current = false;
    last.current = null;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = context();
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    onSave(canvas.toDataURL("image/png"));
  };

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="relative overflow-hidden rounded-md border border-outline-variant bg-surface">
        <canvas
          ref={(el) => {
            // Keep the canvas for the drawing code, and paint the white background once.
            canvasRef.current = el;
            if (el && !el.dataset.ready) {
              const ctx = el.getContext("2d");
              if (ctx) {
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, el.width, el.height);
              }
              el.dataset.ready = "1";
            }
          }}
          width={900}
          height={300}
          role="img"
          aria-label="Signature pad. Draw your signature with the mouse, a finger or a pen."
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          className="block aspect-[3/1] w-full touch-none cursor-crosshair"
        />
        {!hasInk && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-6 text-center font-body text-body-sm text-outline">
            Sign here
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-gutter-sm">
        <button type="button" onClick={save} disabled={!hasInk || saving} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
          {saving ? "Saving…" : "Save drawn signature"}
        </button>
        <button type="button" onClick={clear} disabled={!hasInk} className="rounded-full border border-outline-variant px-gutter-md py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
          Clear
        </button>
      </div>
    </div>
  );
}
