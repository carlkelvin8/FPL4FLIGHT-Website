"use client";

import { useEffect, useRef, useState } from "react";
import "./departure-hero.css";

const COMPASS_TICKS = ["320", "330", "340", "350", "N", "010", "020", "030", "040", "050", "060"];

export function DepartureHero() {
  const [takeoff, setTakeoff] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!motion.matches || !fine.matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;

    function apply() {
      frame = 0;
      if (!root) return;
      root.style.setProperty("--hx", targetX.toFixed(4));
      root.style.setProperty("--hy", targetY.toFixed(4));
    }

    function onMove(event: PointerEvent) {
      if (!root) return;
      const rect = root.getBoundingClientRect();
      targetX = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      targetY = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      if (!frame) frame = requestAnimationFrame(apply);
    }

    function onLeave() {
      targetX = 0;
      targetY = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    }

    root.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.style.removeProperty("--hx");
      root.style.removeProperty("--hy");
    };
  }, []);

  return (
    <section className="departure" id="top" ref={sectionRef} aria-labelledby="departure-title">
      <div className="departure-sky" aria-hidden="true">
        <div key={takeoff} className="departure-camera" />
        <div className="departure-atmosphere" />
      </div>

      {/* Subtle cockpit compass heading tape driven by scroll */}
      <div className="departure-compass" aria-hidden="true">
        <div className="departure-compass-track">
          {COMPASS_TICKS.map((tick) => (
            <span key={tick} className={tick === "N" ? "is-cardinal" : undefined}>
              {tick}
            </span>
          ))}
        </div>
        <span className="departure-compass-caret" />
      </div>

      <div className="container departure-inner">
        <div className="departure-lead" key={`copy-${takeoff}`}>
          <div className="hero-telemetry">
            <span className="telemetry-dot" />
            <span>Philippine Aviation Workspace</span>
            <span className="telemetry-sep" aria-hidden="true">/</span>
            <span className="telemetry-code">14°35′N 120°59′E</span>
          </div>
          <h1 id="departure-title">
            <span className="hero-line"><span>Less paperwork.</span></span>
            <span className="hero-line hero-line-accent"><span>More sky.</span></span>
          </h1>
          <p className="hero-sub">
            Plan the route, complete and sign CAAP forms offline, and log every flight in one calm mobile workspace built for Philippine pilots.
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
            <button
              className="departure-replay"
              type="button"
              onClick={() => setTakeoff((value) => value + 1)}
            >
              <span aria-hidden="true">↺</span> Replay takeoff
            </button>
          </div>
        </div>
        <nav className="departure-index" aria-label="Flight day chapters">
          <a href="#why-us">
            <small>01</small>
            <span>Pre-flight &amp; CAAP plan</span>
          </a>
          <a href="#why-us">
            <small>02</small>
            <span>Offline at the aircraft</span>
          </a>
          <a href="#why-us">
            <small>03</small>
            <span>Logbook after landing</span>
          </a>
        </nav>
      </div>
    </section>
  );
}
