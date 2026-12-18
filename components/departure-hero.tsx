"use client";

import { useEffect, useRef } from "react";
import "./departure-hero.css";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function DepartureHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

    let rafId = 0;
    let targetP = 0;
    let currentP = 0;
    let targetHx = 0;
    let targetHy = 0;
    let currentHx = 0;
    let currentHy = 0;

    function computeTargetP() {
      if (!root) return 0;
      const rect = root.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      return clamp(-rect.top / scrollable, 0, 1);
    }

    function applyState(p: number, hx: number, hy: number) {
      if (!root) return;

      if (!motion.matches || window.innerWidth <= 860) {
        root.style.setProperty("--takeoff-p", "0");
        root.style.setProperty("--fly-x", "0vw");
        root.style.setProperty("--fly-y", "0vh");
        root.style.setProperty("--fly-scale", "1");
        root.style.setProperty("--fly-rot", "0deg");
        root.style.setProperty("--fly-rx", "0deg");
        root.style.setProperty("--fly-ry", "0deg");
        root.style.setProperty("--fly-opacity", "1");
        root.style.setProperty("--trail-p", "0");
        root.style.setProperty("--hx", "0");
        root.style.setProperty("--hy", "0");
        if (speedRef.current) speedRef.current.textContent = "055 KT";
        if (statusRef.current) statusRef.current.textContent = "READY";
        return;
      }

      const smooth = p * p * (3 - 2 * p);
      const accel = Math.pow(p, 1.48);
      const swoop = Math.sin(smooth * Math.PI);

      // Aircraft starts center-foreground, then rockets diagonally upper-left across the sky
      const flyX = -accel * 92; // vw
      const flyY = -accel * 52 - swoop * 6; // vh
      const flyScale = 1 + swoop * 0.3 - Math.pow(p, 2.3) * 0.54;
      const flyRot = -swoop * 10 - accel * 8;
      const flyRx = swoop * 9;
      const flyRy = -swoop * 15;
      const flyOpacity = p < 0.76 ? 1 : clamp(1 - (p - 0.76) / 0.24, 0, 1);
      const trailP = clamp(Math.sin(clamp(p / 0.84, 0, 1) * Math.PI), 0, 1);

      root.style.setProperty("--takeoff-p", p.toFixed(4));
      root.style.setProperty("--fly-x", `${flyX.toFixed(2)}vw`);
      root.style.setProperty("--fly-y", `${flyY.toFixed(2)}vh`);
      root.style.setProperty("--fly-scale", flyScale.toFixed(4));
      root.style.setProperty("--fly-rot", `${flyRot.toFixed(2)}deg`);
      root.style.setProperty("--fly-rx", `${flyRx.toFixed(2)}deg`);
      root.style.setProperty("--fly-ry", `${flyRy.toFixed(2)}deg`);
      root.style.setProperty("--fly-opacity", flyOpacity.toFixed(4));
      root.style.setProperty("--trail-p", trailP.toFixed(4));
      root.style.setProperty("--hx", hx.toFixed(4));
      root.style.setProperty("--hy", hy.toFixed(4));

      if (speedRef.current) {
        const ias = Math.round(55 + accel * 92);
        speedRef.current.textContent = `${String(ias).padStart(3, "0")} KT`;
      }
      if (statusRef.current) {
        statusRef.current.textContent =
          p < 0.06
            ? "SCROLL TO FLY"
            : p < 0.4
              ? "ROTATE · CLIMB"
              : p < 0.76
                ? "FL085 · CLIMB"
                : "AIRBORNE";
      }
    }

    function tick() {
      rafId = 0;
      const dp = targetP - currentP;
      const dx = targetHx - currentHx;
      const dy = targetHy - currentHy;

      currentP += dp * 0.14;
      currentHx += dx * 0.12;
      currentHy += dy * 0.12;

      const settled =
        Math.abs(dp) < 0.0004 && Math.abs(dx) < 0.0008 && Math.abs(dy) < 0.0008;

      if (settled) {
        currentP = targetP;
        currentHx = targetHx;
        currentHy = targetHy;
      }

      applyState(currentP, currentHx, currentHy);

      if (!settled) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function wake() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function onScroll() {
      targetP = computeTargetP();
      wake();
    }

    function onResize() {
      targetP = computeTargetP();
      currentP = targetP;
      applyState(currentP, currentHx, currentHy);
    }

    function onMove(event: PointerEvent) {
      if (!root || !motion.matches || !fine.matches) return;
      const rect = root.getBoundingClientRect();
      targetHx = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      targetHy = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      wake();
    }

    function onLeave() {
      targetHx = 0;
      targetHy = 0;
      wake();
    }

    targetP = computeTargetP();
    currentP = targetP;
    applyState(currentP, 0, 0);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    motion.addEventListener("change", onResize);

    if (fine.matches) {
      root.addEventListener("pointermove", onMove, { passive: true });
      root.addEventListener("pointerleave", onLeave, { passive: true });
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      motion.removeEventListener("change", onResize);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <section className="departure" id="top" ref={sectionRef} aria-labelledby="departure-title">
      <div className="departure-sticky">
        {/* Layer 1: Twilight Cloudscape Background */}
        <div className="departure-sky" aria-hidden="true">
          <div className="departure-camera" />
          <div className="departure-scrim" />
        </div>

        {/* Layer 2: Monumental Split-Offset Display Typography (Midground) */}
        <div className="container hero-monument">
          <h1 id="departure-title" className="hero-display">
            <span className="hero-row hero-row-top">
              <span>Less paperwork.</span>
            </span>
            <span className="hero-row hero-row-bottom">
              <span>More sky.</span>
            </span>
          </h1>
        </div>

        {/* Layer 4: 3D Cirrus Aircraft Floating IN FRONT of the Monumental Type */}
        <div className="hero-aircraft-stage" aria-hidden="true">
          <div className="hero-aircraft-flight">
            <div className="hero-aircraft-hover">
              <span className="aircraft-contrail contrail-upper" />
              <span className="aircraft-contrail contrail-lower" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hero-aircraft.webp"
                alt=""
                width={1232}
                height={570}
                className="hero-aircraft-img"
                decoding="async"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>

        {/* Layer 5: Bottom Architectural Cockpit Console Dock */}
        <div className="container hero-console">
          <div className="hero-console-left">
            <p className="hero-sub">
              Plan the route, sign CAAP forms offline on the ramp, and log every flight in one Philippine mobile flight deck.
            </p>
            <div className="hero-cta-row">
              <a href="#why-us" className="pill-btn pill-btn-primary">
                <span>Follow a flight</span>
                <span className="pill-ic" aria-hidden="true">
                  <i>↓</i>
                  <i>↓</i>
                </span>
              </a>
              <a href="#platform" className="pill-btn pill-btn-ghost">
                <span>Explore the app</span>
                <span className="pill-ic" aria-hidden="true">
                  <i>↗</i>
                  <i>↗</i>
                </span>
              </a>
            </div>
          </div>

          <div className="hero-console-dock" aria-hidden="true">
            <div className="dock-cell">
              <small>ROUTE</small>
              <b>RPLL → RPVM</b>
            </div>
            <div className="dock-cell">
              <small>AIRSPEED</small>
              <b className="dock-accent" ref={speedRef}>055 KT</b>
            </div>
            <div className="dock-cell">
              <small>STATUS</small>
              <b ref={statusRef}>SCROLL TO FLY</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
