"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icon";
import "./product-preview.css";

const tabs = ["Forms", "Flights", "Logbook"] as const;
type Tab = (typeof tabs)[number];

const content: Record<Tab, { title: string; status: string; detail: string; progress: number }[]> = {
  Forms: [
    { title: "CAAP Flight Plan", status: "Completed", detail: "ATS 2019-1 · Signed & exported", progress: 100 },
    { title: "Passenger Manifest", status: "Draft", detail: "6 pax · Weight balanced", progress: 74 },
    { title: "Pre-flight Checklist", status: "Completed", detail: "C172S · RP-C1842 ready", progress: 100 },
  ],
  Flights: [
    { title: "Manila → Cebu", status: "Planned", detail: "RPLL → RPVM · 308 nm", progress: 100 },
    { title: "METAR & NOTAMs", status: "Synced", detail: "RPLL 0200Z · CAVOK", progress: 100 },
    { title: "Fuel & Weight", status: "Draft", detail: "Reserve + alternate", progress: 68 },
  ],
  Logbook: [
    { title: "Pilot Flight Logbook", status: "Saved", detail: "PIC · 1.8 hrs logged", progress: 100 },
    { title: "Aircraft Logbook", status: "Saved", detail: "RP-C1842 · Airframe synced", progress: 100 },
    { title: "Digital Signature", status: "Ready", detail: "Verified on device", progress: 100 },
  ],
};

const bottomIcons = [
  { name: "forms", tab: "Forms" },
  { name: "plane", tab: "Flights" },
  { name: "book", tab: "Logbook" },
  { name: "chat", tab: null },
] as const;

function HardwareKeys() {
  return (
    <>
      <span className="hw-btn hw-action" aria-hidden="true" />
      <span className="hw-btn hw-vol-up" aria-hidden="true" />
      <span className="hw-btn hw-vol-dn" aria-hidden="true" />
      <span className="hw-btn hw-power" aria-hidden="true" />
    </>
  );
}

function DynamicIsland() {
  return (
    <span className="fp-island" aria-hidden="true">
      <span className="fp-speaker" />
      <span className="fp-lens" />
    </span>
  );
}

function StatusRight({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`fp-sys-icons${dark ? " is-dark" : ""}`} aria-hidden="true">
      <svg width="13" height="9" viewBox="0 0 13 9" fill="currentColor">
        <rect x="0" y="6" width="2" height="3" rx="0.6" />
        <rect x="3.5" y="4.2" width="2" height="4.8" rx="0.6" />
        <rect x="7" y="2.2" width="2" height="6.8" rx="0.6" />
        <rect x="10.5" y="0" width="2" height="9" rx="0.6" />
      </svg>
      <span className="fp-battery">
        <i />
      </span>
    </span>
  );
}

export function ProductPreview() {
  const [active, setActive] = useState<Tab>("Forms");
  const stageRef = useRef<HTMLDivElement>(null);
  const centerPhoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;

    function update() {
      frame = 0;
      if (!stage) return;
      if (!motion.matches) {
        stage.style.setProperty("--fan-p", "1");
        stage.style.setProperty("--fan-travel", "0");
        return;
      }
      const rect = stage.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, (vh * 0.96 - rect.top) / (vh * 0.52)));
      const travel = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height))) - 0.5;
      stage.style.setProperty("--fan-p", p.toFixed(4));
      stage.style.setProperty("--fan-travel", travel.toFixed(4));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    motion.addEventListener("change", schedule);

    const center = centerPhoneRef.current;
    const onMove = (event: PointerEvent) => {
      if (!center || !motion.matches || !fine.matches) return;
      const rect = center.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const ny = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      center.style.setProperty("--tilt-x", `${(-ny * 8).toFixed(2)}deg`);
      center.style.setProperty("--tilt-y", `${(nx * 10).toFixed(2)}deg`);
    };
    const onLeave = () => {
      if (!center) return;
      center.style.setProperty("--tilt-x", "0deg");
      center.style.setProperty("--tilt-y", "0deg");
    };

    if (center && fine.matches) {
      center.addEventListener("pointermove", onMove, { passive: true });
      center.addEventListener("pointerleave", onLeave, { passive: true });
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", schedule);
      if (center) {
        center.removeEventListener("pointermove", onMove);
        center.removeEventListener("pointerleave", onLeave);
        center.style.removeProperty("--tilt-x");
        center.style.removeProperty("--tilt-y");
      }
    };
  }, []);

  return (
    <div className="fan-stage product-stage" ref={stageRef}>
      <div className="fan-backdrop-label" aria-hidden="true">
        FLIGHT DECK
      </div>

      <div className="fan-deck">
        {/* Far-left phone: Weather & NOTAMs */}
        <div
          className="fan-phone fan-side fan-outer"
          style={{ "--k": -2, "--a": 2 } as React.CSSProperties}
          aria-hidden="true"
        >
          <HardwareKeys />
          <div className="fp-screen fp-screen-dark">
            <div className="fp-status fp-status-dark">
              <span>09:41</span>
              <DynamicIsland />
              <StatusRight dark />
            </div>
            <div className="fp-head">
              <small>WEATHER &amp; NOTAMS</small>
              <strong>RPLL · Manila</strong>
            </div>
            <div className="fp-metric-box">
              <span>WIND 060/08KT</span>
              <b>CAVOK · 1013 hPa</b>
            </div>
            <div className="fp-mini-list">
              <div><b>RPVM</b><span>Mactan-Cebu · VFR</span></div>
              <div><b>RPLB</b><span>Subic Bay · VFR</span></div>
              <div><b>RPUH</b><span>San Jose · Active</span></div>
            </div>
            <div className="fp-home fp-home-dark" />
          </div>
        </div>

        {/* Near-left phone: CAAP Flight Plan */}
        <div
          className="fan-phone fan-side"
          style={{ "--k": -1, "--a": 1 } as React.CSSProperties}
          aria-hidden="true"
        >
          <HardwareKeys />
          <div className="fp-screen fp-screen-dark">
            <div className="fp-status fp-status-dark">
              <span>09:41</span>
              <DynamicIsland />
              <StatusRight dark />
            </div>
            <div className="fp-head">
              <small>DIGITAL FORM</small>
              <strong>CAAP ATS 2019-1</strong>
            </div>
            <div className="fp-route-card">
              <div>
                <small>DEP</small>
                <b>RPLL</b>
              </div>
              <span>→</span>
              <div>
                <small>DEST</small>
                <b>RPVM</b>
              </div>
            </div>
            <div className="fp-mini-list">
              <div><b>Aircraft</b><span>RP-C1842 · C172</span></div>
              <div><b>Offline Sync</b><span>Saved on device</span></div>
              <div><b>Signature</b><span>Captured ✓</span></div>
            </div>
            <div className="fp-home fp-home-dark" />
          </div>
        </div>

        {/* Center interactive phone */}
        <div
          className="fan-phone fan-center"
          ref={centerPhoneRef}
          style={{ "--k": 0, "--a": 0 } as React.CSSProperties}
        >
          <HardwareKeys />
          <div className="fp-screen fp-screen-light">
            <div className="fp-status">
              <span>09:41</span>
              <DynamicIsland />
              <StatusRight />
            </div>
            <div className="fp-center-head">
              <div>
                <small>YOUR DIGITAL FLIGHT DECK</small>
                <h3>{active}</h3>
              </div>
              <span className="fp-avatar">PF</span>
            </div>
            <div className="fp-stats">
              <div><strong>03</strong><span>Documents</span></div>
              <div><strong>02</strong><span>Completed</span></div>
              <div><strong>01</strong><span>In progress</span></div>
            </div>
            <div className="fp-tabs" role="tablist" aria-label="Explore the app preview">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  id={`tab-${tab}`}
                  role="tab"
                  type="button"
                  aria-selected={active === tab}
                  aria-controls="preview-panel"
                  onClick={() => setActive(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div id="preview-panel" role="tabpanel" aria-labelledby={`tab-${active}`} className="fp-panel">
              {content[active].map((item, index) => (
                <div
                  className="fp-card"
                  key={`${active}-${item.title}`}
                  style={{ "--card-delay": `${index * 70}ms` } as React.CSSProperties}
                >
                  <div className="fp-card-top">
                    <span className="fp-doc-ic">
                      <Icon name={active === "Flights" ? "plane" : active === "Logbook" ? "book" : "forms"} size={14} />
                    </span>
                    <strong>{item.title}</strong>
                    <span className={item.progress === 100 ? "fp-badge-ok" : "fp-badge-draft"}>{item.status}</span>
                  </div>
                  <p>{item.detail}</p>
                  <div className="fp-bar">
                    <span style={{ width: `${item.progress}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="fp-bottom">
              {bottomIcons.map((item) => (
                <span
                  key={item.name}
                  className={item.tab === active ? "is-active" : undefined}
                >
                  <Icon name={item.name} size={17} />
                </span>
              ))}
            </div>
            <div className="fp-home" />
          </div>
        </div>

        {/* Near-right phone: Pilot Logbook */}
        <div
          className="fan-phone fan-side"
          style={{ "--k": 1, "--a": 1 } as React.CSSProperties}
          aria-hidden="true"
        >
          <HardwareKeys />
          <div className="fp-screen fp-screen-dark">
            <div className="fp-status fp-status-dark">
              <span>09:41</span>
              <DynamicIsland />
              <StatusRight dark />
            </div>
            <div className="fp-head">
              <small>PILOT LOGBOOK</small>
              <strong>Flight Records</strong>
            </div>
            <div className="fp-metric-box fp-metric-cobalt">
              <span>RECENT ENTRY</span>
              <b>1.8 HRS · PIC</b>
            </div>
            <div className="fp-mini-list">
              <div><b>RPLL → RPLB</b><span>1.2 hrs · Signed</span></div>
              <div><b>RPLB → RPLL</b><span>1.1 hrs · Signed</span></div>
              <div><b>Aircraft Log</b><span>Auto-linked</span></div>
            </div>
            <div className="fp-home fp-home-dark" />
          </div>
        </div>

        {/* Far-right phone: Pilot Community */}
        <div
          className="fan-phone fan-side fan-outer"
          style={{ "--k": 2, "--a": 2 } as React.CSSProperties}
          aria-hidden="true"
        >
          <HardwareKeys />
          <div className="fp-screen fp-screen-dark">
            <div className="fp-status fp-status-dark">
              <span>09:41</span>
              <DynamicIsland />
              <StatusRight dark />
            </div>
            <div className="fp-head">
              <small>COMMUNITY</small>
              <strong>Pilot Channels</strong>
            </div>
            <div className="fp-channels">
              <span className="is-on"># flight-ops</span>
              <span># weather-ph</span>
              <span># general</span>
              <span># training</span>
            </div>
            <div className="fp-mini-list">
              <div><b>Plaridel Ramp</b><span>CAVOK this morning</span></div>
              <div><b>Subic Ops</b><span>Runway 07 active</span></div>
            </div>
            <div className="fp-home fp-home-dark" />
          </div>
        </div>
      </div>

      <p className="fan-caption">Interactive preview · Tap Forms, Flights, or Logbook on the center screen</p>
    </div>
  );
}
