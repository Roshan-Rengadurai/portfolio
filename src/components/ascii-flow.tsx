"use client";

import { useEffect, useRef } from "react";

/**
 * A fluid ASCII field: a domain-warped scalar field sampled on a character
 * grid, so the glyphs read as smoke or flame curling in place.
 *
 * Rendered to a canvas rather than DOM text, and drawn one `fillText` per
 * (row, colour bucket) instead of one per cell, so a ~70x46 grid costs a few
 * hundred draw calls a frame. The loop is a bare `requestAnimationFrame` with
 * no throttling, so it runs at whatever the display offers (120Hz on
 * ProMotion). It parks itself when scrolled out of view or the tab is hidden,
 * and renders a single still frame under `prefers-reduced-motion`.
 */

// Low-to-high density. Leading space means "empty", which keeps the field airy.
const RAMP = " .:-=+*oO#@";
const CELL_W = 8.5;
const CELL_H = 14;
/** Grid cell -> field-space units. Lower = larger, softer structures. */
const SCALE = 0.42;
const POINTER_RADIUS = 165;

export function AsciiFlow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let cols = 0;
    let rows = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let glyphWidth = CELL_W;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, strength: 0 };
    // Grid centre in field units. Derived from the grid in `layout` so the
    // radial term stays concentric with the elliptical falloff at any size;
    // hard-coding it puts the rings off-centre and the mass reads lopsided.
    let fcx = 0;
    let fcy = 0;

    // Three colour buckets: dim body, mid, bright core.
    let colors = ["#7c6f64", "#fabd2f", "#fe8019"];
    const readColors = () => {
      const css = getComputedStyle(document.documentElement);
      const pick = (name: string, fallback: string) =>
        css.getPropertyValue(name).trim() || fallback;
      colors = [
        pick("--border-strong", "#7c6f64"),
        pick("--accent", "#fabd2f"),
        pick("--accent-strong", "#fe8019"),
      ];
    };
    readColors();

    // Reused per row so the render loop allocates nothing.
    let rowChars: string[][] = [];

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.max(1, Math.floor(width / CELL_W));
      rows = Math.max(1, Math.floor(height / CELL_H));
      fcx = (cols * SCALE) / 2;
      fcy = (rows * SCALE) / 2;

      rowChars = Array.from({ length: colors.length }, () =>
        new Array<string>(cols).fill(" ")
      );

      const family =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--font-mono")
          .trim() || "ui-monospace";
      ctx.font = `${CELL_H - 2}px ${family}, ui-monospace, monospace`;
      ctx.textBaseline = "top";
      glyphWidth = ctx.measureText("M").width || CELL_W;
    };

    const clearPointer = () => {
      pointer.active = false;
    };

    const movePointer = (event: PointerEvent) => {
      if (motion.matches || (event.pointerType === "touch" && !event.buttons)) return;
      const rect = canvas.getBoundingClientRect();
      pointer.targetX = ((event.clientX - rect.left) / glyphWidth) * SCALE;
      pointer.targetY = ((event.clientY - rect.top) / CELL_H) * SCALE;
      if (pointer.strength < 0.01) {
        pointer.x = pointer.targetX;
        pointer.y = pointer.targetY;
      }
      pointer.active = true;
    };

    const endTouch = (event: PointerEvent) => {
      if (event.pointerType === "touch") clearPointer();
    };

    /**
     * Sum-of-sines scalar field in [-1, 1]. Cheap enough to sample twice per
     * cell, which is what buys the domain warp (and with it the curling,
     * fluid motion rather than a sliding plaid).
     */
    const field = (x: number, y: number, t: number) => {
      const dx = x - fcx;
      const dy = y - fcy;
      return (
        (Math.sin(x * 0.19 + t * 0.9) +
          Math.sin(y * 0.27 - t * 0.65) +
          Math.sin((x + y) * 0.13 + t * 0.8) +
          Math.sin(Math.sqrt(dx * dx + dy * dy) * 0.33 - t * 1.15)) *
        0.25
      );
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      const last = RAMP.length - 1;
      const hasPointer = pointer.strength >= 0.01;

      for (let r = 0; r < rows; r++) {
        for (let b = 0; b < colors.length; b++) rowChars[b].fill(" ");

        // Elliptical falloff from the panel centre, so the mass sits in the
        // middle of the column and frays at the edges instead of hitting them.
        const ny = (r / rows - 0.5) * 2;
        const fy = ny * ny;

        for (let c = 0; c < cols; c++) {
          let x = c * SCALE;
          let y = r * SCALE;
          let density = 0;

          if (hasPointer) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const px = (dx * glyphWidth) / (SCALE * POINTER_RADIUS);
            const py = (dy * CELL_H) / (SCALE * POINTER_RADIUS);
            const distanceSquared = px * px + py * py;

            if (distanceSquared < 1) {
              const falloff = 1 - distanceSquared;
              const influence = falloff * falloff * pointer.strength;

              const angle = 2.7 * influence;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              x = pointer.x + dx * cos - dy * sin;
              y = pointer.y + dx * sin + dy * cos;
              density = -0.22 * influence;
            }
          }

          const w = field(x, y, t);
          // Warp the sample point by the field itself, with a slow upward
          // drift so the structure rises as it churns.
          let v = field(x + w * 4.0, y + w * 4.0 - t * 0.9, t * 0.55);

          const nx = (c / cols - 0.5) * 2;
          const falloff = 1 - Math.min(1, (nx * nx * 0.78 + fy * 0.92) * 0.9);
          if (falloff <= 0) continue;

          v = Math.max(0, Math.min(1, (v + 1) * 0.5 + density));
          v = v * v * (3 - 2 * v); // smoothstep: pushes mids apart
          v *= falloff;
          if (v <= 0.08) continue;

          const idx = Math.min(last, (v * last * 1.9) | 0);
          if (idx === 0) continue;

          const bucket = idx > last * 0.66 ? 2 : idx > last * 0.36 ? 1 : 0;
          rowChars[bucket][c] = RAMP[idx];
        }

        const y = r * CELL_H;
        for (let b = 0; b < colors.length; b++) {
          const line = rowChars[b].join("");
          if (!line.trim()) continue;
          ctx.fillStyle = colors[b];
          ctx.globalAlpha = b === 0 ? 0.45 : b === 1 ? 0.8 : 1;
          ctx.fillText(line, 0, y);
        }
      }
      ctx.globalAlpha = 1;
    };

    layout();

    let raf = 0;
    let onScreen = true;
    let lastFrame = 0;
    const start0 = performance.now();

    const loop = (now: number) => {
      const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 1 / 60;
      lastFrame = now;
      const follow = 1 - Math.exp(-dt * 22);
      const fade = 1 - Math.exp(-dt * (pointer.active ? 18 : 5));
      pointer.x += (pointer.targetX - pointer.x) * follow;
      pointer.y += (pointer.targetY - pointer.y) * follow;
      pointer.strength += (Number(pointer.active) - pointer.strength) * fade;
      draw((performance.now() - start0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && !motion.matches) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = 0;
      clearPointer();
      pointer.strength = 0;
    };
    const sync = () => {
      if (onScreen && document.visibilityState === "visible") start();
      else stop();
    };

    const updateMotion = () => {
      if (motion.matches) {
        stop();
        draw(0);
      } else {
        sync();
      }
    };
    updateMotion();

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0 }
    );
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      layout();
      if (motion.matches) draw(0);
    });
    ro.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      readColors();
      if (motion.matches) draw(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", updateMotion);
    canvas.addEventListener("pointerdown", movePointer);
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerleave", clearPointer);
    canvas.addEventListener("pointercancel", clearPointer);
    canvas.addEventListener("pointerup", endTouch);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", updateMotion);
      canvas.removeEventListener("pointerdown", movePointer);
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerleave", clearPointer);
      canvas.removeEventListener("pointercancel", clearPointer);
      canvas.removeEventListener("pointerup", endTouch);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-auto block h-full w-full touch-pan-y"
    />
  );
}
