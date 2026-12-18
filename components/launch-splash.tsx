"use client";

import { useEffect, useState } from "react";
import "./launch-splash.css";

const WORDMARK = "FPL4FLIGHT".split("");

export function LaunchSplash() {
  const [phase, setPhase] = useState<"active" | "leaving" | "done">("active");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }

    const leaveTimer = window.setTimeout(() => setPhase("leaving"), 1280);
    const doneTimer = window.setTimeout(() => setPhase("done"), 1980);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      className={`launch-splash${phase === "leaving" ? " is-leaving" : ""}`}
      aria-hidden="true"
      onClick={() => setPhase("leaving")}
    >
      <div className="splash-glow" />
      <div className="splash-core">
        <div className="splash-emblem">
          <svg className="splash-ring" viewBox="0 0 120 120" fill="none">
            <circle cx="60" cy="60" r="54" className="splash-ring-track" />
            <circle cx="60" cy="60" r="54" className="splash-ring-sweep" />
          </svg>
          <div className="splash-logo-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-logo.png"
              alt=""
              width={64}
              height={64}
              className="splash-logo"
              fetchPriority="high"
            />
          </div>
        </div>

        <div className="splash-wordmark">
          {WORDMARK.map((ch, idx) => (
            <span
              key={idx}
              className={ch === "4" ? "splash-ch splash-four" : "splash-ch"}
              style={{ "--i": idx } as React.CSSProperties}
            >
              {ch}
            </span>
          ))}
        </div>

        <div className="splash-bar">
          <span />
        </div>

        <span className="splash-caption">CLEARED FOR DEPARTURE</span>
      </div>
    </div>
  );
}
