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
  },
  {
    id: "flight-forms",
    num: "02",
    phase: "At the aircraft",
    title: "Carry the paperwork.",
    copy: "Open saved forms right on the ramp, even without signal. Run through pre-flight checklists, capture digital signatures, and sync automatically when you reconnect.",
    badge: "OFFLINE READY · PDF EXPORT",
    metric: "Signed on device, queued to sync",
  },
  {
    id: "flight-log",
    num: "03",
    phase: "After landing",
    title: "Log the flight.",
    copy: "Record flight time in both your pilot and aircraft logbooks before leaving the apron. Your totals, history, and records stay organized for the next leg.",
    badge: "PILOT + AIRCRAFT LOGBOOK",
    metric: "Hours & entries synced",
  },
];

export function FlightStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;
    let lastStep = 0;

    function update() {
      frame = 0;
      if (!root) return;
      if (!motion.matches) {
        root.style.setProperty("--proc-p", "1");
        return;
      }

      const rect = root.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const raw = -rect.top / scrollable;
      const p = Math.min(1, Math.max(0, raw));

      root.style.setProperty("--proc-p", p.toFixed(4));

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

  function cardState(index: number) {
    if (index === active) return "is-front";
    if (index < active) return "is-done";
    if (index === active + 1) return "is-next";
    return "is-far";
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

            {/* Tactile stacked aviation document cards synced to each chapter */}
            <div className="flight-deck-stack" aria-hidden="true">
              {/* Card 01: CAAP Flight Plan */}
              <div className={`deck-card deck-card-plan ${cardState(0)}`}>
                <div className="deck-card-head">
                  <span className="deck-doc-tag">CAAP · ATS 2019-1</span>
                  <span className="deck-pill-sky">READY TO FILE</span>
                </div>

                <div className="deck-route-strip">
                  <div>
                    <small>DEPARTURE</small>
                    <strong>RPLL</strong>
                    <span>Manila</span>
                  </div>
                  <div className="deck-route-line">
                    <span className="deck-route-dash" />
                    <span className="deck-route-dist">308 NM</span>
                  </div>
                  <div className="deck-route-right">
                    <small>DESTINATION</small>
                    <strong>RPVM</strong>
                    <span>Mactan-Cebu</span>
                  </div>
                </div>

                <div className="deck-spec-grid">
                  <div>
                    <small>AIRCRAFT</small>
                    <b>RP-C1842 · C172S</b>
                  </div>
                  <div>
                    <small>RULES / EET</small>
                    <b>VFR · 01:48</b>
                  </div>
                  <div>
                    <small>MANIFEST</small>
                    <b>4 PAX · Linked</b>
                  </div>
                  <div>
                    <small>ALTERNATE</small>
                    <b>RPVI · Iloilo</b>
                  </div>
                </div>
              </div>

              {/* Card 02: Offline Ramp Checklist & On-Device Signature */}
              <div className={`deck-card deck-card-ramp ${cardState(1)}`}>
                <div className="deck-card-head">
                  <span className="deck-doc-tag">RAMP CHECKLIST</span>
                  <span className="deck-pill-amber">OFFLINE READY</span>
                </div>

                <ul className="deck-checks">
                  <li>
                    <span className="deck-check-mark">✓</span>
                    <div>
                      <b>Weight &amp; balance verified</b>
                      <small>Saved locally · No signal required</small>
                    </div>
                  </li>
                  <li>
                    <span className="deck-check-mark">✓</span>
                    <div>
                      <b>Pre-flight walkaround signed</b>
                      <small>RP-C1842 · Ready for PDF export</small>
                    </div>
                  </li>
                </ul>

                <div className="deck-sig-box">
                  <div className="deck-sig-meta">
                    <small>PIC DIGITAL SIGNATURE</small>
                    <span>QUEUED TO SYNC</span>
                  </div>
                  <svg viewBox="0 0 260 54" fill="none" className="deck-sig-svg">
                    <path
                      d="M 14 38 C 28 10, 40 10, 34 38 C 30 48, 52 16, 66 34 C 74 44, 86 22, 98 34 C 110 46, 126 14, 138 30 C 148 42, 168 26, 194 31 C 214 34, 232 28, 246 25"
                      className="deck-sig-path"
                    />
                  </svg>
                </div>
              </div>

              {/* Card 03: Pilot & Aircraft Logbook */}
              <div className={`deck-card deck-card-log ${cardState(2)}`}>
                <div className="deck-card-head">
                  <span className="deck-doc-tag">LOGBOOK ENTRY</span>
                  <span className="deck-pill-green">SYNCED</span>
                </div>

                <div className="deck-log-hero">
                  <div>
                    <small>FLIGHT TIME LOGGED</small>
                    <strong>1.8 <span>HRS</span></strong>
                  </div>
                  <div className="deck-log-leg">
                    <span>RPLL → RPVM</span>
                    <small>PIC · Day VFR</small>
                  </div>
                </div>

                <div className="deck-log-rows">
                  <div className="deck-log-row">
                    <span>Pilot Logbook</span>
                    <b>Updated · 142.6 hrs total</b>
                  </div>
                  <div className="deck-log-row">
                    <span>Aircraft Log · RP-C1842</span>
                    <b>Airframe &amp; Hobbs linked</b>
                  </div>
                </div>

                <div className="deck-log-bar">
                  <span />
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
