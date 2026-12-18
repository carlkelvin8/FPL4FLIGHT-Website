"use client";

import { useState, type FormEvent } from "react";

const TOPICS = [
  "App access",
  "Flight school or team",
  "Partnership",
  "Product support",
] as const;

type Topic = (typeof TOPICS)[number];

export function ContactForm({ email }: { email: string }) {
  const [topic, setTopic] = useState<Topic>("App access");
  const [message, setMessage] = useState("");

  function contact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const subject = `FPL4FLIGHT — ${topic}`;
    const body = `Name: ${fields.get("name")}\nEmail: ${fields.get("email")}\nTopic: ${topic}\n\n${fields.get("message")}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setMessage("Your email app is opening with your message prepared. Send it there to reach our team.");
  }

  return (
    <form className="contact-form dispatch-form" onSubmit={contact}>
      <div className="dispatch-form-head">
        <span>DIRECT DISPATCH</span>
        <small>Opens your email app · No auto-submit</small>
      </div>

      <div className="topic-field">
        <span className="field-label" id="contact-topic-label">
          What are we talking about?
        </span>
        <div className="topic-pills" role="radiogroup" aria-labelledby="contact-topic-label">
          {TOPICS.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={topic === item}
              className={`topic-pill${topic === item ? " is-selected" : ""}`}
              onClick={() => setTopic(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="form-pair">
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            placeholder="Juan dela Cruz"
            required
            maxLength={100}
          />
        </label>
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            maxLength={200}
          />
        </label>
      </div>

      <label>
        Your message
        <textarea
          name="message"
          placeholder="Tell us about your flight workflow, school, or how we can help…"
          rows={4}
          required
          maxLength={4000}
        />
      </label>

      <div className="form-bottom">
        <span>
          Prepared locally on your device.
          <br />
          Nothing is sent until you hit Send in your mail app.
        </span>
        <button className="pill-btn dispatch-submit" type="submit">
          <span>Prepare email</span>
          <span className="pill-ic" aria-hidden="true">
            <i>↗</i>
            <i>↗</i>
          </span>
        </button>
      </div>

      {message && (
        <p className="form-feedback" role="status">
          {message}
        </p>
      )}
    </form>
  );
}
