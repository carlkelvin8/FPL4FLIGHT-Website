"use client";

import { useEffect, useRef, useState } from "react";
import "./departure-hero.css";

const COMPASS_TICKS = ["320", "330", "340", "350", "N", "010", "020", "030", "040", "050", "060"];

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function DepartureHero() {
  const [takeoff, setTakeoff] = useState(0);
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
        if (statusRef.current) statusRef.current.textContent = "READY FOR DEPARTURE";
        return;
      }

      // Smooth S-curve acceleration + dramatic 3D swoop & climb
      const smooth = p * p * (3 - 2 * p);
      const accel = Math.pow(p, 1.52);
      const swoop = Math.sin(smooth * Math.PI);

      // Fly diagonally along the aircraft's nose vector (upper-left)
      const flyX = -accel * 108; // vw
      const flyY = -accel * 56 - swoop * 5.5; // vh
      const flyScale = 1 + swoop * 0.28 - Math.pow(p, 2.3) * 0.52;
      const flyRot = -swoop * 9.5 - accel * 7.5; // gentle nose-up bank
      const flyRx = swoop * 9;
      const flyRy = -swoop * 14;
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
            ? "SCROLL TO TAKE OFF"
            : p < 0.38
              ? "ROTATE · POSITIVE CLIMB"
              : p < 0.76
                ? "CLIMBING · FL085"
                : "AIRBORNE · ON COURSE";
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

    // Initial sync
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

  function handleReplay() {
    setTakeoff((v) => v + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="departure" id="top" ref={sectionRef} aria-labelledby="departure-title">
      <div className="departure-sticky">
        <div className="departure-sky" aria-hidden="true">
          <div key={takeoff} className="departure-camera" />
          <div className="departure-atmosphere" />
          <div className="departure-speedlines" />
        </div>

        {/* Cockpit compass heading tape driven by scroll */}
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

        {/* 3D Scroll-Takeoff Aircraft Layer */}
        <div className="hero-aircraft-stage" aria-hidden="true">
          <div className="hero-aircraft-flight" key={`plane-${takeoff}`}>
            <div className="hero-aircraft-hover">
              {/* Tapered luminous wingtip vortex contrails aligned to both winglets */}
              <span className="aircraft-contrail contrail-upper" />
              <span className="aircraft-contrail contrail-lower" />
              <span className="aircraft-glow" />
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
          {/* Soft foreground cloud mist veil for 3D depth as aircraft climbs */}
          <div className="hero-cloud-veil" />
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
                onClick={handleReplay}
              >
                <span aria-hidden="true">↺</span> Replay takeoff
              </button>
            </div>
          </div>

          <div className="departure-bottom">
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

            <div className="departure-airspeed" aria-hidden="true">
              <span className="airspeed-pulse" />
              <span className="airspeed-val" ref={speedRef}>055 KT</span>
              <span className="airspeed-lbl" ref={statusRef}>SCROLL TO TAKE OFF</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
