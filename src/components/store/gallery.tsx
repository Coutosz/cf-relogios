"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, ViewTransition, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/components/ui/cn";
import { ChevronLeftIcon, ChevronRightIcon, ExpandIcon, MinusIcon, OrbitIcon, PlusIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { watchTransitionName } from "./transition-names";
import { Turntable } from "./turntable";
import { useMediaQuery } from "./use-media-query";

type Img = { url: string; alt: string; width: number; height: number };
type Spin = { frames: number; width: number; height: number };

/**
 * Product gallery:
 *  - photos: thumbnails + arrow keys (when the gallery has focus) + swipe on touch;
 *    desktop magnifier lens (fine pointers only, not with reduced motion);
 *    fullscreen viewer (button or Enter) with zoom by buttons, keyboard, wheel, double-click and pinch;
 *  - 360°: when the product has a turntable sequence, a second mode loads it on demand;
 *  - the main photo shares its view-transition name with the catalog card (morph on navigation).
 */
export function Gallery({
  images,
  name,
  slug,
  illustrative,
  spin,
}: {
  images: Img[];
  name: string;
  slug: string;
  illustrative: boolean;
  spin?: Spin | null;
}) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const [mode, setMode] = useState<"fotos" | "360">("fotos");
  const count = images.length;
  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count]);
  const current = images[index];

  const onKey = (e: KeyboardEvent) => {
    if (count < 2) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  // Swipe between photos on touch screens.
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId || count < 2) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.5) go(dx < 0 ? 1 : -1);
  };

  if (!current) {
    return <div className="plate aspect-[4/5]" />;
  }

  const overlayBtn =
    "label inline-flex h-10 items-center gap-2 bg-night/65 px-3 text-paper transition-colors hover:text-brass focus-visible:outline-offset-2";

  return (
    <div className="flex flex-col gap-4 lg:flex-row-reverse lg:gap-5">
      <div className="relative min-w-0 flex-1">
        {spin ? (
          <div className="mb-3 flex items-center justify-between gap-4 border-b border-line pb-3">
            <p className="eyebrow whitespace-nowrap text-mist">
              {mode === "fotos" ? (
                <>
                  Foto <span className="num text-ivory">{String(index + 1).padStart(2, "0")}</span> /{" "}
                  {String(count).padStart(2, "0")}
                </>
              ) : (
                <>Vista 360°<span className="hidden sm:inline"> · {spin.frames} quadros</span></>
              )}
            </p>
            <div className="flex" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                aria-pressed={mode === "fotos"}
                onClick={() => setMode("fotos")}
                className="label h-9 whitespace-nowrap border border-line-strong px-3 text-mist transition-colors hover:text-ivory aria-pressed:border-ivory aria-pressed:text-ivory"
              >
                Fotos
              </button>
              <button
                type="button"
                aria-pressed={mode === "360"}
                onClick={() => setMode("360")}
                className="label -ml-px inline-flex h-9 items-center gap-1.5 whitespace-nowrap border border-line-strong px-3 text-mist transition-colors hover:text-ivory aria-pressed:border-ivory aria-pressed:text-ivory"
              >
                <OrbitIcon size={15} /> Girar 360°
              </button>
            </div>
          </div>
        ) : null}

        {mode === "360" && spin ? (
          <Turntable slug={slug} name={name} illustrative={illustrative} {...spin} />
        ) : (
          <>
            <ViewTransition name={watchTransitionName(slug)} share="morph" default="none">
              <div
                role="group"
                aria-roledescription="galeria"
                aria-label={`Fotos de ${name}`}
                tabIndex={0}
                onKeyDown={onKey}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                className="plate plate-vignette aspect-[4/5] touch-pan-y focus-visible:outline-offset-4"
              >
                {images.map((img, i) => (
                  <Image
                    key={img.url}
                    src={img.url}
                    alt={i === index ? img.alt || name : ""}
                    aria-hidden={i === index ? undefined : true}
                    fill
                    priority={i === 0}
                    sizes="(min-width: 1440px) 50rem, (min-width: 1024px) 52vw, 100vw"
                    className={cn(
                      "object-cover transition-opacity duration-[600ms] ease-luxe motion-reduce:transition-none",
                      i === index ? "opacity-100" : "opacity-0",
                    )}
                  />
                ))}
                <Lens src={current.url} />
                <p className="sr-only" aria-live="polite">
                  Foto {index + 1} de {count}
                </p>
                {count > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => go(-1)}
                      aria-label="Foto anterior"
                      className="absolute left-2 top-1/2 z-[2] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-night/60 text-paper transition-colors hover:text-brass lg:hidden"
                    >
                      <ChevronLeftIcon size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => go(1)}
                      aria-label="Próxima foto"
                      className="absolute right-2 top-1/2 z-[2] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-night/60 text-paper transition-colors hover:text-brass lg:hidden"
                    >
                      <ChevronRightIcon size={18} />
                    </button>
                  </>
                ) : null}
                <button type="button" onClick={() => setFull(true)} className={cn(overlayBtn, "absolute bottom-3 right-3 z-[2]")}>
                  <ExpandIcon size={15} /> Ampliar
                </button>
                {illustrative ? (
                  <p className="eyebrow absolute bottom-3 left-3 z-[2] bg-night/60 px-2 py-1 text-paper/75">
                    Imagem ilustrativa
                  </p>
                ) : null}
              </div>
            </ViewTransition>
            {count > 1 ? (
              <div className="mt-3 flex justify-center gap-1.5 lg:hidden" aria-hidden="true">
                {images.map((img, i) => (
                  <span key={img.url} className={cn("h-px w-6 transition-colors", i === index ? "bg-gold" : "bg-line-strong")} />
                ))}
              </div>
            ) : null}
          </>
        )}
      </div>

      {count > 1 ? (
        <ul className={cn("hidden gap-3 lg:flex lg:w-20 lg:flex-col", spin && "lg:pt-[3.25rem]")} aria-label="Miniaturas">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => {
                  setMode("fotos");
                  setIndex(i);
                }}
                aria-label={`Ver foto ${i + 1} de ${count}`}
                aria-current={mode === "fotos" && i === index ? "true" : undefined}
                className={cn(
                  "plate relative block aspect-[4/5] w-full border transition-[border-color,opacity] duration-[220ms]",
                  mode === "fotos" && i === index ? "border-brass" : "border-transparent opacity-60 hover:opacity-100",
                )}
              >
                <Image src={img.url} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <Sheet open={full} onClose={() => setFull(false)} side="full" title={name} closeLabel="Fechar visualização ampliada"
        headerExtra={<span className="num text-[0.8125rem] text-mist">{String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>}
      >
        {full ? <ZoomPane key={current.url} img={current} name={name} onPrev={count > 1 ? () => go(-1) : undefined} onNext={count > 1 ? () => go(1) : undefined} /> : null}
      </Sheet>
    </div>
  );
}

/** Desktop magnifier: a round lens with the full-resolution photo at 2.2×. */
function Lens({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = useMediaQuery("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

  useEffect(() => {
    const lens = ref.current;
    const host = lens?.parentElement;
    if (!enabled || !lens || !host) return;
    const ZOOM = 2.2;
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = host.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const size = lens.offsetWidth;
      lens.style.opacity = "1";
      lens.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`;
      lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
      lens.style.backgroundPosition = `${-(x * ZOOM - size / 2)}px ${-(y * ZOOM - size / 2)}px`;
    };
    const leave = () => {
      lens.style.opacity = "0";
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-[3] h-44 w-44 rounded-full border border-brass/70 opacity-0 shadow-[0_18px_50px_rgba(0,0,0,0.55)] transition-opacity duration-200"
      style={{ backgroundImage: `url(${src})`, backgroundRepeat: "no-repeat" }}
    />
  );
}

const MIN = 1;
const MAX = 4;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function ZoomPane({ img, name, onPrev, onNext }: { img: Img; name: string; onPrev?: () => void; onNext?: () => void }) {
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const lastTap = useRef(0);

  const limit = useCallback((s: number, x: number, y: number) => {
    const el = box.current;
    if (!el || s <= 1) return { s: Math.max(s, 1), x: 0, y: 0 };
    const mx = (el.clientWidth * (s - 1)) / 2;
    const my = (el.clientHeight * (s - 1)) / 2;
    return { s, x: clamp(x, -mx, mx), y: clamp(y, -my, my) };
  }, []);

  const zoomBy = useCallback((factor: number) => setView((v) => limit(clamp(v.s * factor, MIN, MAX), v.x * factor, v.y * factor)), [limit]);
  const pan = (dx: number, dy: number) => setView((v) => limit(v.s, v.x + dx, v.y + dy));
  const toggle = () => setView((v) => (v.s > 1 ? { s: 1, x: 0, y: 0 } : limit(2.5, 0, 0)));

  // Wheel zoom needs a non-passive listener.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = 60;
    const zoomed = view.s > 1;
    switch (e.key) {
      case "+":
      case "=":
        zoomBy(1.25);
        break;
      case "-":
      case "_":
        zoomBy(1 / 1.25);
        break;
      case "0":
        setView({ s: 1, x: 0, y: 0 });
        break;
      case "Enter":
      case " ":
        toggle();
        break;
      case "ArrowLeft":
        if (zoomed) pan(step, 0);
        else onPrev?.();
        break;
      case "ArrowRight":
        if (zoomed) pan(-step, 0);
        else onNext?.();
        break;
      case "ArrowUp":
        if (zoomed) pan(0, step);
        break;
      case "ArrowDown":
        if (zoomed) pan(0, -step);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), s: view.s };
    }
    if (e.pointerType === "touch" && pointers.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) toggle();
      lastTap.current = now;
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const s = clamp((pinch.current.s * d) / pinch.current.d, MIN, MAX);
      setView((v) => limit(s, v.x, v.y));
    } else if (pointers.current.size === 1) {
      pan(next.x - prev.x, next.y - prev.y);
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const pct = Math.round(view.s * 100);
  return (
    <div className="flex h-full flex-col">
      <div
        ref={box}
        tabIndex={0}
        role="img"
        aria-label={`${img.alt || name}. Zoom ${pct}%. Use + e − para ampliar, setas para mover, 0 para restaurar.`}
        onKeyDown={onKeyDown}
        onDoubleClick={toggle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          "plate relative min-h-0 flex-1 touch-none select-none focus-visible:outline-offset-[-4px]",
          view.s > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
        )}
      >
        <div
          className="absolute inset-0 transition-transform duration-150 ease-out motion-reduce:transition-none"
          style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` }}
        >
          <Image src={img.url} alt="" fill sizes="100vw" quality={90} className="object-contain" draggable={false} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <div className="flex items-center gap-1">
          {onPrev ? (
            <button type="button" onClick={onPrev} aria-label="Foto anterior" className="inline-flex h-11 w-11 items-center justify-center hover:text-gold">
              <ChevronLeftIcon size={18} />
            </button>
          ) : null}
          {onNext ? (
            <button type="button" onClick={onNext} aria-label="Próxima foto" className="inline-flex h-11 w-11 items-center justify-center hover:text-gold">
              <ChevronRightIcon size={18} />
            </button>
          ) : null}
        </div>
        <p className="eyebrow hidden text-mist sm:block">Arraste para mover · role, + e − ou pinça para ampliar</p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => zoomBy(1 / 1.25)} disabled={view.s <= MIN} aria-label="Reduzir zoom" className="inline-flex h-11 w-11 items-center justify-center hover:text-gold disabled:text-mist/40">
            <MinusIcon size={16} />
          </button>
          <span className="num w-12 text-center text-[0.8125rem] text-mist" aria-live="polite">
            {pct}%
          </span>
          <button type="button" onClick={() => zoomBy(1.25)} disabled={view.s >= MAX} aria-label="Ampliar zoom" className="inline-flex h-11 w-11 items-center justify-center hover:text-gold disabled:text-mist/40">
            <PlusIcon size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
