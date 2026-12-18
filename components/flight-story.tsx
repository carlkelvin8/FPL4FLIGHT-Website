"use client";

import { useEffect, useRef, useState } from "react";
import "./flight-story.css";

const chapters = [
  {
    id: "flight-plan",
    num: "01",
    code: "PRE-FLIGHT",
    phase: "Before departure",
    title: "Build the plan.",
    copy: "Start with your aircraft, route, and crew. Complete your CAAP flight plan (ATS 2019-1) and keep your passenger manifest linked right beside it.",
    badge: "RPLL → RPVM · ATS 2019-1",
    theme: "paper",
  },
  {
    id: "flight-forms",
    num: "02",
    code: "RAMP OPS",
    phase: "At the aircraft",
    title: "Carry the paperwork.",
    copy: "Open saved forms right on the ramp, even without signal. Run through pre-flight checklists, capture digital signatures on-device, and auto-sync on reconnect.",
    badge: "OFFLINE READY · PDF EXPORT",
    theme: "cockpit",
  },
  {
    id: "flight-log",
    num: "03",
    code: "LOGBOOK",
    phase: "After landing",
    title: "Log the flight.",
    copy: "Record flight time in both your pilot and aircraft logbooks before leaving the apron. Your totals, history, and airframe hours stay organized.",
    badge: "PILOT + AIRCRAFT LOGBOOK",
    theme: "ivory",
  },
] as const;

export function FlightStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let rafId = 0;
    let targetP = 0;
    let currentP = 0;
    let lastStep = 0;

    function computeTargetP() {
      if (!root) return 0;
      const rect = root.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      return Math.min(1, Math.max(0, -rect.top / scrollable));
    }

    function applyP(p: number) {
      if (!root) return;
      if (!motion.matches) {
        root.style.setProperty("--proc-p", "1");
        return;
      }
      root.style.setProperty("--proc-p", p.toFixed(4));
      const step = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
      if (step !== lastStep) {
        lastStep = step;
        setActive(step);
      }
    }

    function tick() {
      rafId = 0;
      const diff = targetP - currentP;
      currentP += diff * 0.22;
      if (Math.abs(diff) < 0.0004) currentP = targetP;
      applyP(currentP);
      if (Math.abs(targetP - currentP) >= 0.0004) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onScroll() {
      targetP = computeTargetP();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function onResize() {
      targetP = computeTargetP();
      currentP = targetP;
      applyP(currentP);
    }

    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    motion.addEventListener("change", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      motion.removeEventListener("change", onResize);
    };
  }, []);

  function jumpToStep(index: number) {
    const root = sectionRef.current;
    if (!root) return;
    if (window.innerWidth <= 960) {
      setActive(index);
      return;
    }
    const scrollable = Math.max(0, root.offsetHeight - window.innerHeight);
    const targetP = index === 0 ? 0.05 : index === 1 ? 0.5 : 0.94;
    const top = root.getBoundingClientRect().top + window.scrollY + scrollable * targetP;
    window.scrollTo({ top, behavior: "smooth" });
  }

  return (
    <section
      className="flight-story sheet sheet-light"
      id="why-us"
      ref={sectionRef}
      aria-labelledby="flight-story-title"
    >
      <div className="flight-sticky">
        <div className="container runway-shell">
          {/* Editorial top header + continuous flight progress track */}
          <div className="runway-head">
            <div>
              <span className="runway-kicker">FLIGHT DAY WORKFLOW · {chapters[active].num} / 03</span>
              <h2 id="flight-story-title">One flight day. Three calm moments.</h2>
            </div>
            <div className="runway-head-right">
              <div className="runway-track" aria-hidden="true">
                <span className="runway-track-fill" />
                <span className="runway-track-plane">✈</span>
              </div>
              <a href="#statement" className="runway-skip">
                Skip chapter ↓
              </a>
            </div>
          </div>

          {/* 3-Panel Expanding Accordion Deck */}
          <div className="runway-panels" role="tablist" aria-label="Flight day phases">
            {chapters.map((chapter, i) => {
              const isActive = active === i;
              return (
                <article
                  key={chapter.id}
                  id={chapter.id}
                  role="tab"
                  tabIndex={0}
                  aria-selected={isActive}
                  onClick={() => jumpToStep(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      jumpToStep(i);
                    }
                  }}
                  className={`rpanel rpanel-${chapter.theme}${isActive ? " is-open" : ""}`}
                >
                  {/* Collapsed vertical strip label */}
                  <div className="rpanel-rail" aria-hidden={isActive}>
                    <span className="rpanel-rail-num">{chapter.num}</span>
                    <span className="rpanel-rail-code">{chapter.code}</span>
                    <span className="rpanel-rail-phase">{chapter.phase}</span>
                  </div>

                  {/* Expanded rich interior */}
                  <div className="rpanel-body">
                    <div className="rpanel-top">
                      <span className="rpanel-pill">
                        <b>{chapter.num}</b> {chapter.phase}
                      </span>
                      <span className="rpanel-badge">{chapter.badge}</span>
                    </div>

                    <div className="rpanel-content">
                      <div className="rpanel-text">
                        <h3>{chapter.title}</h3>
                        <p>{chapter.copy}</p>
                      </div>

                      {/* Bespoke embedded aviation artifact per panel */}
                      {i === 0 && (
                        <div className="rpanel-artifact art-plan" aria-hidden="true">
                          <div className="art-route">
                            <div>
                              <small>DEP · 13</small>
                              <strong>RPLL</strong>
                              <span>Manila</span>
                            </div>
                            <div className="art-route-mid">
                              <span />
                              <b>308 NM</b>
                            </div>
                            <div className="art-route-end">
                              <small>DEST · 16</small>
                              <strong>RPVM</strong>
                              <span>Cebu</span>
                            </div>
                          </div>
                          <div className="art-specs">
                            <span><b>RP-C1842</b> · C172S</span>
                            <span><b>VFR</b> · 01:48 EET</span>
                            <span><b>4 PAX</b> · Manifest linked</span>
                          </div>
                        </div>
                      )}

                      {i === 1 && (
                        <div className="rpanel-artifact art-ramp" aria-hidden="true">
                          <div className="art-checks">
                            <span>✓ Weight &amp; balance verified</span>
                            <span>✓ Walkaround signed offline</span>
                            <span>✓ Queued for auto-sync</span>
                          </div>
                          <div className="art-sig">
                            <small>PIC DIGITAL SIGNATURE</small>
                            <svg viewBox="0 0 260 48" fill="none">
                              <path
                                d="M 12 34 C 26 8, 40 9, 34 34 C 30 43, 52 14, 68 30 C 78 40, 90 18, 104 29 C 118 40, 134 12, 148 27 C 160 38, 182 22, 210 27 C 228 30, 244 25, 254 22"
                                className="art-sig-path"
                              />
                            </svg>
                          </div>
                        </div>
                      )}

                      {i === 2 && (
                        <div className="rpanel-artifact art-log" aria-hidden="true">
                          <div className="art-log-main">
                            <div>
                              <small>LOGGED TIME</small>
                              <strong>1.8 <span>HRS</span></strong>
                            </div>
                            <div className="art-log-meta">
                              <b>RPLL → RPVM</b>
                              <small>Pilot: 142.6 hrs · RP-C1842 linked</small>
                            </div>
                          </div>
                          <div className="art-log-bar">
                            <span />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile stacked fallback (below 960px) */}
      <div className="container flight-mobile-list">
        <span className="runway-kicker">FLIGHT DAY WORKFLOW</span>
        <h2 className="flight-mobile-heading">One flight day. Three calm moments.</h2>
        {chapters.map((chapter) => (
          <article key={`m-${chapter.id}`} className={`flight-mobile-card rpanel-${chapter.theme}`}>
            <span className="rpanel-pill">
              <b>{chapter.num}</b> {chapter.phase}
            </span>
            <h3>{chapter.title}</h3>
            <p>{chapter.copy}</p>
            <span className="rpanel-badge">{chapter.badge}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
