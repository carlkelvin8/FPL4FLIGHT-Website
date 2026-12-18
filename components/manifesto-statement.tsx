"use client";

import { useEffect, useRef } from "react";
import "./manifesto-statement.css";

const WORDS = [
  "Preparing",
  "for",
  "a",
  "flight",
  "shouldn’t",
  "mean",
  "chasing",
  "paperwork.",
  "Every",
  "plan,",
  "signature,",
  "and",
  "logbook",
  "entry",
  "belongs",
  "in",
  "one",
  "flight",
  "deck.",
];

export function ManifestoStatement() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let frame = 0;

    function update() {
      frame = 0;
      if (!root) return;
      if (!motion.matches) {
        root.style.setProperty("--stmt-p", "1");
        return;
      }
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const scrollable = Math.max(1, rect.height - vh);
      // Begin illuminating as the section enters view so the opening words are already sharp
      const p = Math.min(1, Math.max(0, (vh * 0.32 - rect.top) / (scrollable + vh * 0.22)));
      root.style.setProperty("--stmt-p", p.toFixed(4));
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

  return (
    <section
      className="manifesto-section sheet sheet-dark"
      id="statement"
      ref={sectionRef}
      aria-label="FPL4FLIGHT philosophy"
      style={{ "--word-count": WORDS.length } as React.CSSProperties}
    >
      <div className="manifesto-sticky">
        <div className="manifesto-ring" aria-hidden="true" />
        <div className="container manifesto-inner">
          <div className="manifesto-glow" aria-hidden="true" />
          <p className="manifesto-text">
            {WORDS.map((word, index) => {
              const isAccent = index >= WORDS.length - 2;
              return (
                <span
                  key={`${word}-${index}`}
                  className={isAccent ? "stmt-word stmt-accent" : "stmt-word"}
                  style={{ "--w-i": index } as React.CSSProperties}
                >
                  {word}{" "}
                </span>
              );
            })}
          </p>
          <div className="manifesto-horizon" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}
