"use client";

import { useEffect, useRef, useState } from "react";
import "./flight-story.css";

const chapters = [
  {
    id: "flight-plan",
    num: "01",
    phase: "Before departure",
    title: "Build the plan.",
    copy: "Start with your aircraft, route, and crew. Complete your CAAP flight plan (ATS 2019-1) and keep your passenger manifest right beside it.",
    badge: "RPLL → RPVM · ATS 2019-1",
    metric: "Forms & manifests linked",
    telemetry: { leg: "RPLL · MANILA", alt: "GND", state: "PLAN FILED" },
  },
  {
    id: "flight-forms",
    num: "02",
    phase: "At the aircraft",
    title: "Carry the paperwork.",
    copy: "Open saved forms right on the ramp, even without signal. Run through pre-flight checklists, capture digital signatures, and sync automatically when you reconnect.",
    badge: "OFFLINE READY · PDF EXPORT",
    metric: "Signed on device, queued to sync",
    telemetry: { leg: "RPLB · ENROUTE", alt: "FL085", state: "OFFLINE SYNC" },
  },
  {
    id: "flight-log",
    num: "03",
    phase: "After landing",
    title: "Log the flight.",
    copy: "Record flight time in both your pilot and aircraft logbooks before leaving the apron. Your totals, history, and records stay organized for the next leg.",
    badge: "PILOT + AIRCRAFT LOGBOOK",
    metric: "Hours & entries synced",
    telemetry: { leg: "RPVM · CEBU", alt: "APRON", state: "1.8 HRS LOGGED" },
  },
];

const ROUTE_PATH = "M 54 252 C 118 190, 152 132, 206 146 C 260 160, 294 96, 358 58";

export function FlightStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const planeRef = useRef<SVGGElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let lastStep = 0;
    let totalLen = 0;

    function initPath() {
      const pEl = pathRef.current;
      const tEl = trailRef.current;
      if (!pEl || !tEl) return;
      totalLen = pEl.getTotalLength();
      tEl.style.strokeDasharray = `${totalLen}`;
    }

    initPath();

    function update() {
      frame = 0;
      if (!root) return;
      const pEl = pathRef.current;
      const tEl = trailRef.current;
      const plane = planeRef.current;

      if (!motion.matches) {
        root.style.setProperty("--proc-p", "1");
        if (tEl) tEl.style.strokeDashoffset = "0";
        return;
      }

      const rect = root.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const raw = -rect.top / scrollable;
      const p = Math.min(1, Math.max(0, raw));

      root.style.setProperty("--proc-p", p.toFixed(4));

      // Continuous SVG route trail & banking aircraft position
      if (pEl && tEl && plane && totalLen > 0) {
        const dist = totalLen * p;
        tEl.style.strokeDashoffset = `${(totalLen - dist).toFixed(2)}`;

        const pt = pEl.getPointAtLength(dist);
        const ahead = pEl.getPointAtLength(Math.min(totalLen, dist + 3));
        const behind = pEl.getPointAtLength(Math.max(0, dist - 3));
        const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI;
        plane.setAttribute("transform", `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angle.toFixed(2)})`);
      }

      const step = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
      if (step !== lastStep) {
        lastStep = step;
        setActive(step);
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    motion.addEventListener("change", schedule);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
    };
  }, []);

  function jumpToStep(index: number) {
    const root = sectionRef.current;
    if (!root) return;
    const isDesktop = window.innerWidth > 900;
    if (!isDesktop) {
      setActive(index);
      return;
    }
    const scrollable = Math.max(0, root.offsetHeight - window.innerHeight);
    const targetP = index === 0 ? 0.06 : index === 1 ? 0.5 : 0.94;
    const top = root.getBoundingClientRect().top + window.scrollY + scrollable * targetP;
    window.scrollTo({ top, behavior: "smooth" });
  }

  return (
    <section
      className="flight-story sheet sheet-dark"
      id="why-us"
      ref={sectionRef}
      aria-labelledby="flight-story-title"
    >
      <div className="flight-sticky">
        <div className="flight-ambient" aria-hidden="true" />
        <div className="container flight-frame">
          <div className="flight-topbar">
            <div className="flight-kicker">
              <span>Flight day workflow</span>
              <span className="flight-counter">{chapters[active].num} / 03</span>
            </div>
            <a href="#statement" className="flight-skip">
              Skip chapter ↓
            </a>
          </div>

          <div className="flight-stage">
            <div className="flight-copy-col">
              <div className="flight-ghost-num" aria-hidden="true">
                {chapters[active].num}
              </div>
              <h2 id="flight-story-title" className="sr-only">
                A day in the flight deck
              </h2>

              <div className="flight-slides">
                {chapters.map((chapter, i) => (
                  <article
                    key={chapter.id}
                    id={chapter.id}
                    className={`flight-slide${active === i ? " is-active" : active > i ? " is-before" : ""}`}
                    aria-hidden={active !== i}
                  >
                    <span className="flight-phase-pill">
                      <b>{chapter.num}</b>
                      {chapter.phase}
                    </span>
                    <h3>{chapter.title}</h3>
                    <p>{chapter.copy}</p>
                    <div className="flight-meta-chip">
                      <span>{chapter.badge}</span>
                      <small>{chapter.metric}</small>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Live scroll-scrubbed Philippine flight route instrument */}
            <div className="flight-radar-card" aria-hidden="true">
              <div className="radar-header">
                <span className="radar-dot" />
                <span>LIVE LEG TRACK · RP-C1842</span>
                <span className="radar-state">{chapters[active].telemetry.state}</span>
              </div>

              <div className="radar-canvas">
                <svg viewBox="0 0 412 300" fill="none" className="radar-svg">
                  <defs>
                    <linearGradient id="routeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="55%" stopColor="#7dd3fc" />
                      <stop offset="100%" stopColor="#f5b963" />
                    </linearGradient>
                    <filter id="planeGlow" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="3.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Subtle aviation radar rings */}
                  <circle cx="206" cy="150" r="56" className="radar-ring" />
                  <circle cx="206" cy="150" r="112" className="radar-ring" />
                  <circle cx="206" cy="150" r="168" className="radar-ring" />
                  <line x1="206" y1="8" x2="206" y2="292" className="radar-axis" />
                  <line x1="16" y1="150" x2="396" y2="150" className="radar-axis" />

                  {/* Planned dashed route */}
                  <path
                    ref={pathRef}
                    d={ROUTE_PATH}
                    className="radar-route-base"
                  />

                  {/* Scroll-drawn active flight trail */}
                  <path
                    ref={trailRef}
                    d={ROUTE_PATH}
                    stroke="url(#routeGrad)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    className="radar-route-trail"
                  />

                  {/* Waypoint 1: RPLL Manila */}
                  <g className={`radar-wp${active >= 0 ? " is-reached" : ""}${active === 0 ? " is-current" : ""}`}>
                    <circle cx="54" cy="252" r="14" className="radar-wp-halo" />
                    <circle cx="54" cy="252" r="4.5" className="radar-wp-core" />
                    <text x="68" y="256" className="radar-wp-code">RPLL</text>
                    <text x="68" y="270" className="radar-wp-sub">01 · Plan</text>
                  </g>

                  {/* Waypoint 2: RPLB Ramp / Enroute */}
                  <g className={`radar-wp${active >= 1 ? " is-reached" : ""}${active === 1 ? " is-current" : ""}`}>
                    <circle cx="206" cy="146" r="14" className="radar-wp-halo" />
                    <circle cx="206" cy="146" r="4.5" className="radar-wp-core" />
                    <text x="220" y="142" className="radar-wp-code">RPLB</text>
                    <text x="220" y="156" className="radar-wp-sub">02 · Offline</text>
                  </g>

                  {/* Waypoint 3: RPVM Cebu */}
                  <g className={`radar-wp${active >= 2 ? " is-reached" : ""}${active === 2 ? " is-current" : ""}`}>
                    <circle cx="358" cy="58" r="14" className="radar-wp-halo" />
                    <circle cx="358" cy="58" r="4.5" className="radar-wp-core" />
                    <text x="284" y="48" className="radar-wp-code">RPVM</text>
                    <text x="272" y="62" className="radar-wp-sub">03 · Logbook</text>
                  </g>

                  {/* Banking aircraft icon following the path */}
                  <g ref={planeRef} transform="translate(54, 252) rotate(-38)" filter="url(#planeGlow)">
                    <path
                      d="M 11 0 L -5 -7 L -2 0 L -5 7 Z"
                      fill="#f5b963"
                      stroke="#ffffff"
                      strokeWidth="0.9"
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>
              </div>

              <div className="radar-footer">
                <div>
                  <small>WAYPOINT</small>
                  <b>{chapters[active].telemetry.leg}</b>
                </div>
                <div>
                  <small>PHASE</small>
                  <b>{chapters[active].telemetry.alt}</b>
                </div>
                <div>
                  <small>FORMS</small>
                  <b>ATS 2019-1</b>
                </div>
              </div>
            </div>
          </div>

          <div className="flight-segments" role="tablist" aria-label="Flight day steps">
            {chapters.map((chapter, i) => (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={active === i}
                className={`flight-seg${active === i ? " is-active" : active > i ? " is-past" : ""}`}
                style={{ "--seg-i": i } as React.CSSProperties}
                onClick={() => jumpToStep(i)}
              >
                <span className="flight-seg-bar">
                  <span />
                </span>
                <span className="flight-seg-label">
                  <small>{chapter.num}</small> {chapter.phase}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile stacked fallback (visible below 900px) */}
      <div className="container flight-mobile-list">
        <h2 className="flight-mobile-heading">A day in the flight deck.</h2>
        {chapters.map((chapter) => (
          <article key={`m-${chapter.id}`} className="flight-mobile-card">
            <span className="flight-phase-pill">
              <b>{chapter.num}</b>
              {chapter.phase}
            </span>
            <h3>{chapter.title}</h3>
            <p>{chapter.copy}</p>
            <div className="flight-meta-chip">
              <span>{chapter.badge}</span>
              <small>{chapter.metric}</small>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
