"use client";

import { useEffect, useRef } from "react";
import "./flight-cursor.css";

const INTERACTIVE_SELECTOR =
  'a, button, summary, [role="tab"], [role="radio"], .rpanel:not(.is-open)';
const TEXT_SELECTOR = "input, textarea, select, [contenteditable='true']";

export function FlightCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!fine.matches || !motion.matches) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    document.documentElement.classList.add("has-flight-cursor");

    let rafId = 0;
    let visible = false;
    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;

    function setState(mode: "default" | "hover" | "text") {
      dot!.dataset.mode = mode;
      ring!.dataset.mode = mode;
    }

    function show() {
      if (visible) return;
      visible = true;
      dot!.dataset.visible = "true";
      ring!.dataset.visible = "true";
    }

    function hide() {
      if (!visible) return;
      visible = false;
      delete dot!.dataset.visible;
      delete ring!.dataset.visible;
    }

    function tick() {
      rafId = 0;
      const dx = targetX - ringX;
      const dy = targetY - ringY;
      ringX += dx * 0.2;
      ringY += dy * 0.2;

      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
        ringX = targetX;
        ringY = targetY;
      }

      ring!.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;

      if (Math.abs(targetX - ringX) >= 0.15 || Math.abs(targetY - ringY) >= 0.15) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;

      if (!visible) {
        ringX = targetX;
        ringY = targetY;
        ring!.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;
        show();
      }

      dot!.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;

      const target = event.target as HTMLElement | null;
      if (target?.closest(TEXT_SELECTOR)) {
        setState("text");
      } else if (target?.closest(INTERACTIVE_SELECTOR)) {
        setState("hover");
      } else {
        setState("default");
      }

      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function onDown() {
      dot!.dataset.pressed = "true";
      ring!.dataset.pressed = "true";
    }

    function onUp() {
      delete dot!.dataset.pressed;
      delete ring!.dataset.pressed;
    }

    function onLeave() {
      hide();
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove("has-flight-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <div className="fc-ring" ref={ringRef} aria-hidden="true">
        <span className="fc-ring-inner" />
      </div>
      <div className="fc-dot" ref={dotRef} aria-hidden="true">
        <span className="fc-dot-inner" />
      </div>
    </>
  );
}
