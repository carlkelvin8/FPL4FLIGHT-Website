"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "./icon";
import "./contact-form.css";

const TOPICS = [
  { label: "App access", short: "App access", code: "01", tag: "ACC" },
  { label: "Flight school or team", short: "Flight school", code: "02", tag: "FLT" },
  { label: "Partnership", short: "Partnership", code: "03", tag: "PRT" },
  { label: "Product support", short: "Support", code: "04", tag: "SUP" },
] as const;

type TopicLabel = (typeof TOPICS)[number]["label"];

const BARCODE_WEIGHTS = [
  3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 3, 1, 1, 3,
];

export function ContactForm({ email }: { email: string }) {
  const [topic, setTopic] = useState<TopicLabel>("App access");
  const [pilotName, setPilotName] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [brief, setBrief] = useState("");
  const [dispatched, setDispatched] = useState(false);
  const [feedback, setFeedback] = useState("");

  const activeTopic = TOPICS.find((t) => t.label === topic) ?? TOPICS[0];
  const isReady = pilotName.trim().length > 0 && replyEmail.trim().includes("@") && brief.trim().length > 0;
  const displayCaller = pilotName.trim() ? pilotName.trim().toUpperCase().slice(0, 18) : "PILOT / GUEST";

  function contact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subject = `FPL4FLIGHT — ${topic}`;
    const body = `Name: ${pilotName}\nEmail: ${replyEmail}\nTopic: ${topic}\n\n${brief}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setDispatched(true);
    setFeedback("Your email app is opening with your dispatch prepared. Hit Send there to reach our flight deck.");
  }

  return (
    <div className={`bp-ticket${dispatched ? " is-dispatched" : isReady ? " is-ready" : ""}`}>
      {/* Left Main Clearance Body */}
      <form className="bp-main" onSubmit={contact}>
        <div className="bp-ribbon">
          <div className="bp-ribbon-left">
            <span className="bp-ribbon-brand">FPL4FLIGHT</span>
            <span className="bp-ribbon-sep" aria-hidden="true">/</span>
            <span>DISPATCH CLEARANCE</span>
          </div>
          <div className="bp-status-pill" aria-live="polite">
            <span className="bp-status-dot" />
            <span>{dispatched ? "CLEARED TO SEND" : isReady ? "READY TO TRANSMIT" : "DRAFT BRIEF"}</span>
          </div>
        </div>

        <div className="bp-body">
          <div className="bp-header">
            <h2>File a message to the flight deck.</h2>
            <p>
              App access, flight school onboarding, or a cleaner workflow for your aviation team — fill out your slip below.
            </p>
          </div>

          <div className="bp-switch-group">
            <span className="bp-micro-label" id="contact-topic-label">
              SELECT CHANNEL
            </span>
            <div className="bp-switches" role="radiogroup" aria-labelledby="contact-topic-label">
              {TOPICS.map((item) => {
                const selected = topic === item.label;
                return (
                  <button
                    key={item.label}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`bp-switch${selected ? " is-selected" : ""}`}
                    onClick={() => {
                      setTopic(item.label);
                      setDispatched(false);
                    }}
                  >
                    <span className="bp-switch-code">
                      {item.code} · {item.tag}
                    </span>
                    <strong>{item.short}</strong>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bp-fields-row">
            <label className="bp-field">
              <span className="bp-micro-label">YOUR NAME / CALLSIGN</span>
              <input
                name="name"
                autoComplete="name"
                placeholder="Capt. Juan dela Cruz"
                value={pilotName}
                onChange={(e) => {
                  setPilotName(e.target.value);
                  setDispatched(false);
                }}
                required
                maxLength={100}
              />
              <span className="bp-field-bar" aria-hidden="true" />
            </label>

            <label className="bp-field">
              <span className="bp-micro-label">REPLY EMAIL</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="pilot@example.com"
                value={replyEmail}
                onChange={(e) => {
                  setReplyEmail(e.target.value);
                  setDispatched(false);
                }}
                required
                maxLength={200}
              />
              <span className="bp-field-bar" aria-hidden="true" />
            </label>
          </div>

          <label className="bp-field bp-field-msg">
            <span className="bp-micro-label">FLIGHT BRIEF / MESSAGE</span>
            <textarea
              name="message"
              placeholder="Tell us about your aircraft, flight school, or how FPL4FLIGHT can help…"
              rows={3}
              value={brief}
              onChange={(e) => {
                setBrief(e.target.value);
                setDispatched(false);
              }}
              required
              maxLength={4000}
            />
            <span className="bp-field-bar" aria-hidden="true" />
          </label>

          <div className="bp-actions">
            <span className="bp-privacy-note">
              Prepared locally on your device.
              <br />
              Nothing is sent until you hit Send in your mail app.
            </span>
            <button className="pill-btn bp-submit" type="submit">
              <span>{dispatched ? "Open email again" : "Prepare email"}</span>
              <span className="pill-ic" aria-hidden="true">
                <i>↗</i>
                <i>↗</i>
              </span>
            </button>
          </div>

          {feedback && (
            <p className="bp-feedback" role="status">
              {feedback}
            </p>
          )}
        </div>
      </form>

      {/* Perforated Tear-Off Seam with Semicircular Punch Notches */}
      <div className="bp-seam" aria-hidden="true" />

      {/* Right Live-Updating Boarding Stub */}
      <aside className="bp-stub dispatch-panel" aria-label="Direct contact details and live dispatch summary">
        <div className="dispatch-grid-bg" aria-hidden="true" />

        <div className="bp-stub-top">
          <span className="bp-stub-kicker">BOARDING STUB · LIVE</span>
          <span className="bp-stub-coords">14°53′N 120°51′E</span>
        </div>

        <div className="bp-stub-route" aria-hidden="true">
          <div>
            <small>FROM</small>
            <strong>YOU</strong>
          </div>
          <div className="bp-stub-plane">
            <span />
            <Icon name="plane" size={16} />
            <span />
          </div>
          <div className="bp-stub-dest">
            <small>TO · HQ</small>
            <strong>RPLP</strong>
          </div>
        </div>

        <div className="bp-stub-meta">
          <div>
            <small>SENDER</small>
            <b>{displayCaller}</b>
          </div>
          <div>
            <small>CHANNEL</small>
            <b>{activeTopic.code} · {activeTopic.tag}</b>
          </div>
        </div>

        <div className="bp-stub-links">
          <a href={`mailto:${email}`} className="bp-freq-link">
            <span className="bp-freq-ic">
              <Icon name="mail" size={15} />
            </span>
            <span>
              <small>EMAIL DISPATCH</small>
              <strong>{email}</strong>
            </span>
            <i aria-hidden="true">↗</i>
          </a>

          <a href="tel:+639223839052" className="bp-freq-link">
            <span className="bp-freq-ic">
              <Icon name="compass" size={15} />
            </span>
            <span>
              <small>DIRECT LINE</small>
              <strong>0922 383 9052</strong>
            </span>
            <i aria-hidden="true">↗</i>
          </a>

          <div className="bp-freq-link bp-freq-static">
            <span className="bp-freq-ic bp-freq-amber">
              <Icon name="plane" size={15} />
            </span>
            <span>
              <small>BASE · PLARIDEL</small>
              <strong>Brgy. Agnaya, Plaridel, Bulacan</strong>
            </span>
          </div>
        </div>

        <div className="bp-barcode-wrap" aria-hidden="true">
          <div className="bp-barcode">
            {BARCODE_WEIGHTS.map((w, i) => (
              <span key={i} style={{ flexGrow: w }} />
            ))}
          </div>
          <div className="bp-barcode-foot">
            <span>FPL4-RPLP-2026</span>
            <span>{dispatched ? "CLEARED ✓" : "STANDBY"}</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
