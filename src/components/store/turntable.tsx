"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/components/ui/cn";
import { DragIcon } from "@/components/ui/icons";

type Props = {
  slug: string;
  name: string;
  frames: number;
  width: number;
  height: number;
  illustrative: boolean;
  className?: string;
};

const frameUrl = (slug: string, i: number) => `/products/${slug}/360/${String(i).padStart(2, "0")}.webp`;
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Coarse-to-fine load order (0°, 180°, 90°, 270°, …) so a rough turn works before every frame arrives. */
function loadOrder(n: number) {
  const order: number[] = [];
  const seen = new Set<number>();
  for (let step = n; step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < n; i += step) {
      if (!seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    }
    if (step === 1) break;
  }
  for (let i = 0; i < n; i++) if (!seen.has(i)) order.push(i);
  return order;
}

/**
 * 360° viewer built from a Blender turntable sequence (public/products/<slug>/360/NN.webp).
 *  - Frames are fetched only when the viewer is opened (it mounts on demand), coarse first.
 *  - Drag horizontally (mouse, pen or touch; vertical page scroll still works on touch),
 *    or focus it and use the arrow keys, Page Up/Down, Home and End. It is an ARIA slider
 *    whose value is the angle in degrees.
 *  - Nothing moves on its own, so there is nothing to reduce for prefers-reduced-motion
 *    beyond the one-off hint animation (disabled in CSS).
 */
export function Turntable({ slug, name, frames, width, height, illustrative, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const drag = useRef<{ x: number; start: number; id: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [touched, setTouched] = useState(false);
  const hintId = useId();
  const step = 360 / frames;
  const deg = Math.round(index * step);

  // Load the sequence (six requests at a time, coarse-to-fine).
  useEffect(() => {
    let cancelled = false;
    images.current = new Array(frames).fill(null);
    const queue = loadOrder(frames);
    const next = async (): Promise<void> => {
      const i = queue.shift();
      if (i === undefined || cancelled) return;
      const img = new window.Image();
      img.decoding = "async";
      img.src = frameUrl(slug, i);
      try {
        await img.decode();
        if (cancelled) return;
        images.current[i] = img;
        setLoaded((n) => n + 1);
      } catch {
        /* a missing frame is skipped; the nearest loaded one is shown instead */
      }
      return next();
    };
    void Promise.all(Array.from({ length: 6 }, next));
    return () => {
      cancelled = true;
    };
  }, [slug, frames]);

  // Draw the requested frame, or the nearest one already decoded.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let img: HTMLImageElement | null = null;
    for (let d = 0; d <= frames / 2 && !img; d++) {
      img = images.current[mod(index + d, frames)] ?? images.current[mod(index - d, frames)] ?? null;
    }
    if (!img) return;
    const frame = requestAnimationFrame(() => ctx.drawImage(img, 0, 0, canvas.width, canvas.height));
    return () => cancelAnimationFrame(frame);
  }, [index, loaded, frames]);

  const turn = (delta: number) => {
    setTouched(true);
    setIndex((i) => mod(i + delta, frames));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const quarter = Math.round(frames / 4);
    const map: Record<string, () => void> = {
      ArrowRight: () => turn(1),
      ArrowUp: () => turn(1),
      ArrowLeft: () => turn(-1),
      ArrowDown: () => turn(-1),
      PageUp: () => turn(quarter),
      PageDown: () => turn(-quarter),
      Home: () => setIndex(0),
      End: () => setIndex(frames - 1),
    };
    const action = map[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { x: e.clientX, start: index, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTouched(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // One full turn per ~1.1 widths of drag; dragging right turns the watch to the right.
    const w = e.currentTarget.getBoundingClientRect().width || 1;
    const delta = Math.round(((e.clientX - d.x) / (w * 1.1)) * frames);
    setIndex(mod(d.start + delta, frames));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const progress = Math.round((loaded / frames) * 100);

  return (
    <div className={cn("relative", className)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Vista 360° de ${name}`}
        aria-describedby={hintId}
        aria-valuemin={0}
        aria-valuemax={Math.round((frames - 1) * step)}
        aria-valuenow={deg}
        aria-valuetext={`${deg} graus`}
        aria-busy={loaded < frames}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="plate plate-vignette aspect-[4/5] cursor-grab touch-pan-y select-none active:cursor-grabbing focus-visible:outline-offset-4"
      >
        {/* Static first frame: visible at once, and the fallback if the canvas never draws. */}
        <Image src={frameUrl(slug, 0)} alt="" fill unoptimized sizes="(min-width: 1024px) 52vw, 100vw" className="object-cover" />
        <canvas ref={canvasRef} width={width} height={height} aria-hidden="true" className="absolute inset-0 h-full w-full" />

        <div className="pointer-events-none absolute inset-x-3 top-3 z-[2] flex items-start justify-between gap-3">
          <span className="eyebrow bg-night/60 px-2 py-1 text-paper/80">
            <span className="num text-paper">{String(deg).padStart(3, "0")}°</span>
          </span>
          {loaded < frames ? (
            <span className="eyebrow bg-night/60 px-2 py-1 text-paper/70" aria-hidden="true">
              Carregando {progress}%
            </span>
          ) : null}
        </div>

        {!touched ? (
          <p
            aria-hidden="true"
            className="eyebrow pointer-events-none absolute inset-x-0 bottom-14 z-[2] flex items-center justify-center gap-2 text-paper/80"
          >
            <DragIcon size={18} className="drag-hint" /> Arraste para girar
          </p>
        ) : null}

        {illustrative ? (
          <p className="eyebrow pointer-events-none absolute bottom-3 left-3 z-[2] bg-night/60 px-2 py-1 text-paper/75">
            Render 3D ilustrativo
          </p>
        ) : null}
      </div>

      {/* Degree scale: 0–360 ruler with the current angle. */}
      <div aria-hidden="true" className="mt-3">
        <div className="relative h-3">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: [
                "linear-gradient(var(--color-line-strong), var(--color-line-strong))",
                "repeating-linear-gradient(90deg, var(--color-line-strong) 0 1px, transparent 1px calc(100% / 12))",
              ].join(","),
              backgroundSize: "100% 1px, 100% 7px",
              backgroundPosition: "0 100%, 0 100%",
              backgroundRepeat: "no-repeat",
            }}
          />
          <span
            className="absolute bottom-0 h-3 w-px bg-gold transition-[left] duration-100 ease-out motion-reduce:transition-none"
            style={{ left: `${(index / frames) * 100}%` }}
          />
        </div>
        <div className="eyebrow mt-1.5 flex justify-between text-mist">
          <span>0°</span>
          <span>90°</span>
          <span>180°</span>
          <span>270°</span>
          <span>360°</span>
        </div>
      </div>
      <p id={hintId} className="sr-only">
        Arraste na imagem ou use as setas do teclado para girar o relógio.
      </p>
    </div>
  );
}
