"use client";

import { useEffect, useRef } from "react";

/**
 * Custom cursor (docs/04): a small dot plus a thin ring; over links and buttons the ring
 * becomes a blade outline with a label (VIEW for internal links, ENTER for external ones, or
 * `data-cursor="…"` on the element; plain buttons get no label). Fast movement leaves a short ink trail (≤ 20 points, 300 ms fade).
 * Desktop with a fine pointer only, never with reduced motion; the system cursor stays in
 * text inputs. One RAF loop, transforms only, no React state per frame.
 */
const TRAIL_MAX = 20;
const TRAIL_LIFE = 300; // ms
const TRAIL_MIN_SPEED = 1.2; // px per ms before the trail appears

function labelFor(el: Element): string {
  const custom = el.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
  if (custom) return custom;
  const a = el.closest("a[href]");
  if (a) return a.getAttribute("target") === "_blank" ? "ENTER" : "VIEW";
  return ""; // plain buttons: the blade alone, no label
}

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;
    const d = dot.current;
    const r = ring.current;
    const l = label.current;
    const cv = canvas.current;
    if (!d || !r || !l || !cv) return;
    const ctx = cv.getContext("2d");
    const root = document.documentElement;

    let x = -100;
    let y = -100;
    let rx = x;
    let ry = y;
    let lastT = performance.now();
    let lastX = x;
    let lastY = y;
    let shown = false;
    let active = false;
    let raf = 0;
    let inked = false;
    const trail: { x: number; y: number; t: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = window.innerWidth * dpr;
      cv.height = window.innerHeight * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      const now = performance.now();
      const speed = Math.hypot(x - lastX, y - lastY) / Math.max(now - lastT, 1);
      if (speed > TRAIL_MIN_SPEED) {
        trail.push({ x, y, t: now });
        if (trail.length > TRAIL_MAX) trail.shift();
      }
      lastX = x;
      lastY = y;
      lastT = now;
      if (!shown) {
        shown = true;
        rx = x;
        ry = y;
        root.classList.add("has-cursor");
      }
    };

    const onOver = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t) return;
      const inText = !!t.closest("input, textarea, select, [contenteditable='true']");
      root.classList.toggle("cursor-text", inText);
      const hit = !inText && t.closest("a[href], button:not([disabled]), [data-cursor], label[for]");
      active = !!hit;
      r.dataset.active = active ? "true" : "false";
      if (hit) l.textContent = labelFor(hit);
    };

    const onLeave = () => {
      shown = false;
      root.classList.remove("has-cursor");
    };
    const onDown = () => r.classList.add("cursor-press");
    const onUp = () => r.classList.remove("cursor-press");

    const loop = () => {
      raf = requestAnimationFrame(loop);
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      if (!ctx) return;
      const now = performance.now();
      while (trail.length && now - trail[0].t > TRAIL_LIFE) trail.shift();
      // touch the canvas only while there is ink on it: clearing a full-screen canvas every
      // frame makes the compositor re-upload it (a 2560x1600 texture on a 175% laptop)
      if (trail.length < 2 && !inked) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      inked = trail.length > 1;
      if (inked) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < trail.length; i++) {
          const k = 1 - (now - trail[i].t) / TRAIL_LIFE;
          ctx.strokeStyle = `rgba(237, 234, 227, ${0.35 * k})`;
          ctx.lineWidth = 0.6 + 2.4 * k * (i / trail.length);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
      }
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("has-cursor", "cursor-text");
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="cursor-layer" aria-hidden="true">
      <canvas ref={canvas} className="cursor-trail" />
      <div ref={ring} className="cursor-ring" data-active="false">
        <svg className="cursor-blade" viewBox="0 0 40 40" fill="none">
          <path d="M6 34 L30 10 L34 6 L33 11 L9 35 Z" strokeWidth="1.2" />
          <path d="M5 29 L11 35" strokeWidth="1.2" />
        </svg>
        <span ref={label} className="cursor-label" />
      </div>
      <div ref={dot} className="cursor-dot" />
    </div>
  );
}
