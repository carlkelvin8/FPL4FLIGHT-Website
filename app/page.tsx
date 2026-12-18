import Image from "next/image";
import Link from "next/link";
import { DepartureHero } from "../components/departure-hero";
import { FlightStory } from "../components/flight-story";
import { ManifestoStatement } from "../components/manifesto-statement";
import { ProductPreview } from "../components/product-preview";
import { ContactForm } from "../components/contact-form";
import { SiteMotion } from "../components/site-motion";
import { Icon } from "../components/icon";

const supportEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact.fpl4flight@gmail.com";

const features = [
  {
    number: "01",
    icon: "forms",
    title: "Paperwork, without the paper chase.",
    text: "Complete CAAP flight plans (ATS 2019-1), passenger manifests, and pre-flight checklists. Capture signatures on-device and export clean PDFs in seconds.",
    tags: ["Digital forms", "Signatures", "PDF export"],
    className: "bento-wide",
  },
  {
    number: "02",
    icon: "compass",
    title: "A clearer path to departure.",
    text: "Bring flight planning, weather briefings, NOTAMs, and pilot utilities into one preparation workflow.",
    tags: ["Flight planning", "Weather & NOTAMs"],
    className: "bento-dark",
  },
  {
    number: "03",
    icon: "book",
    title: "Every flight has a story.",
    text: "Maintain both pilot and aircraft logbooks side by side. Your flight hours, routes, and entries stay organized and ready.",
    tags: ["Pilot logbook", "Aircraft records"],
    className: "",
  },
  {
    number: "04",
    icon: "chat",
    title: "A community on your frequency.",
    text: "Connect with fellow Philippine pilots through focused channels for flight ops, weather updates, training, and general hangar talk.",
    tags: ["Pilot community", "Chat channels"],
    className: "bento-wide bento-sky",
  },
];

const pillars = [
  {
    code: "OFFLINE",
    title: "Reliable on the ramp",
    text: "Open, edit, and sign saved forms even when hangar or provincial ramp signal drops. Changes queue and sync when you reconnect.",
  },
  {
    code: "CAAP",
    title: "Built for Philippine ops",
    text: "Templates, ICAO workflows, and documentation layouts grounded in how Philippine general aviation and flight schools actually operate.",
  },
  {
    code: "PLARIDEL",
    title: "Close to the flight line",
    text: "Crafted from Brgy. Agnaya, Plaridel, Bulacan — listening directly to student pilots, instructors, and fleet operators.",
  },
];

const faqs = [
  [
    "What is FPL4FLIGHT?",
    "FPL4FLIGHT is a mobile aviation workspace that brings digital forms, flight planning, logbooks, pilot tools, and community chat together. It is designed with Philippine aviation workflows in mind.",
  ],
  [
    "Can I use my forms offline?",
    "Saved forms can be opened and edited offline while your saved session remains valid. New forms from another device need to finish downloading first. Queued changes sync when you reconnect; weather and community features require a connection.",
  ],
  [
    "Can I sign and export documents?",
    "Yes. The app supports captured and attached signatures, document previews, and PDF exports for supported form templates.",
  ],
  [
    "How can I get access or see subscription options?",
    "Contact us below for app access. Current plans, prices, and eligibility are shown in the mobile app’s Subscription & Pricing page.",
  ],
  [
    "Can flight schools or aviation teams get in touch?",
    "Absolutely. Use the contact form to tell us about your team, training workflow, or partnership idea.",
  ],
];

export default function Home() {
  return (
    <>
      <SiteMotion />
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="floating-nav-wrap" data-nav-theme="dark">
        <div className="floating-nav">
          <a className="brand" href="#top" aria-label="FPL4FLIGHT home">
            <Image src="/brand-logo.png" width={34} height={34} alt="" priority />
            <span>
              FPL<span className="brand-four">4</span>FLIGHT
            </span>
          </a>

          <nav className="pill-nav-links" aria-label="Main navigation">
            <a href="#why-us">Flight day</a>
            <a href="#platform">Platform</a>
            <a href="#company">Company</a>
            <a href="#faq">FAQ</a>
          </nav>

          <a href="#contact" className="pill-nav-cta">
            <span>Get access</span>
            <span className="pill-ic" aria-hidden="true">
              <i>↗</i>
              <i>↗</i>
            </span>
          </a>

          <details className="mobile-menu">
            <summary aria-label="Navigation menu">
              <span />
              <span />
            </summary>
            <nav aria-label="Mobile navigation">
              <a href="#why-us">Flight day</a>
              <a href="#platform">Platform</a>
              <a href="#company">Company</a>
              <a href="#faq">FAQ</a>
              <a href="#contact">Get access</a>
            </nav>
          </details>
        </div>
      </header>

      <main id="main">
        <div data-surface="dark">
          <DepartureHero />
        </div>

        <div data-surface="dark">
          <FlightStory />
        </div>

        <div data-surface="dark">
          <ManifestoStatement />
        </div>

        {/* Platform & 5-Phone Fanned Showcase */}
        <section className="sheet sheet-light platform-sheet" id="platform" data-surface="light">
          <div className="container section">
            <div className="section-head platform-head">
              <div>
                <span className="kicker-tag">The platform</span>
                <h2>Your flight deck, beyond the cockpit.</h2>
              </div>
              <p>
                One calm mobile app for the forms, briefings, logbooks, and conversations that make up your flying day.
              </p>
            </div>

            <ProductPreview />

            <div className="bento-grid">
              {features.map((feature) => (
                <article key={feature.number} className={`bento-card ${feature.className}`}>
                  <div className="bento-top">
                    <span className="bento-icon">
                      <Icon name={feature.icon} size={24} />
                    </span>
                    <span className="bento-num">{feature.number}</span>
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                  <div className="bento-tags">
                    {feature.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  {feature.icon === "chat" && (
                    <div className="channel-visual" aria-hidden="true">
                      <span># flight-ops</span>
                      <span># weather-ph</span>
                      <span># general</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Our Company */}
        <section className="sheet sheet-dark company-sheet" id="company" data-surface="dark">
          <div className="container section">
            <div className="company-grid">
              <div className="company-left">
                <span className="kicker-tag kicker-dark">Our company</span>
                <h2>A better flying experience starts on the ground.</h2>
              </div>
              <div className="company-story">
                <p className="company-lead">
                  We’re building FPL4FLIGHT around a simple idea: aviation paperwork should work with you, not slow your departure.
                </p>
                <p>
                  Preparing for a flight involves more than drawing a line on a chart. There are forms to complete, signatures to collect, records to maintain, and fellow pilots to stay connected with.
                </p>
                <p>
                  Our focus is practical: dependable offline tools, organized documentation, and a pilot community that stays within reach — built for the realities of flying in the Philippines.
                </p>
                <a href="#contact" className="pill-btn pill-btn-primary">
                  <span>Start a conversation</span>
                  <span className="pill-ic" aria-hidden="true">
                    <i>↗</i>
                    <i>↗</i>
                  </span>
                </a>
              </div>
            </div>

            <div className="pillars-grid">
              {pillars.map((pillar) => (
                <article key={pillar.code} className="pillar-card">
                  <span className="pillar-code">{pillar.code}</span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ & Contact */}
        <section className="sheet sheet-light support-sheet" id="faq" data-surface="light">
          <div className="container section faq-layout">
            <div className="faq-left">
              <span className="kicker-tag">Good to know</span>
              <h2>A few things before takeoff.</h2>
              <p>
                Have a question about flight schools, team onboarding, or app access?{" "}
                <a href="#contact" className="inline-link">
                  Talk to our team ↗
                </a>
              </p>
            </div>
            <div className="faq-list">
              {faqs.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    <span>{question}</span>
                    <span className="faq-plus" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="container contact-divider" />

          <div className="container section contact-wrap" id="contact">
            <div className="dispatch-shell">
              <div className="dispatch-panel contact-copy">
                <div className="dispatch-grid-bg" aria-hidden="true" />
                <div className="dispatch-top-bar">
                  <span className="kicker-tag kicker-dark">Let’s connect</span>
                  <span className="dispatch-coords">14°53′N 120°51′E</span>
                </div>

                <h2>Your next chapter starts here.</h2>
                <p className="dispatch-lead">
                  Looking for app access, flight school onboarding, or a cleaner workflow for your aviation team? Reach our flight deck directly.
                </p>

                <div className="dispatch-channels">
                  <a className="channel-card" href={`mailto:${supportEmail}`}>
                    <span className="channel-ic">
                      <Icon name="mail" size={18} />
                    </span>
                    <span className="channel-meta">
                      <small>EMAIL DISPATCH</small>
                      <strong>{supportEmail}</strong>
                    </span>
                    <span className="channel-arrow" aria-hidden="true">↗</span>
                  </a>

                  <a className="channel-card" href="tel:+639223839052">
                    <span className="channel-ic">
                      <Icon name="compass" size={18} />
                    </span>
                    <span className="channel-meta">
                      <small>DIRECT LINE</small>
                      <strong>0922 383 9052</strong>
                    </span>
                    <span className="channel-arrow" aria-hidden="true">↗</span>
                  </a>

                  <div className="channel-card channel-card-static">
                    <span className="channel-ic">
                      <Icon name="plane" size={18} />
                    </span>
                    <span className="channel-meta">
                      <small>BASE · PLARIDEL</small>
                      <strong>Brgy. Agnaya, Plaridel, Bulacan</strong>
                    </span>
                  </div>
                </div>

                <div className="dispatch-status-foot">
                  <span className="live-dot" />
                  <span>For pilots. For flight schools. For the journey.</span>
                </div>
              </div>

              <ContactForm email={supportEmail} />
            </div>
          </div>
        </section>
      </main>

      <footer className="sheet sheet-dark arrival-footer" id="footer" data-surface="dark">
        <div className="container">
          <div className="arrival-directory">
            <div className="arrival-contact">
              <h2>Clear for departure.</h2>
              <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
              <address>Brgy. Agnaya, Plaridel, Bulacan</address>
            </div>
            <nav aria-label="Explore the website">
              <h3>Explore</h3>
              <a href="#why-us">Flight day</a>
              <a href="#platform">Platform</a>
              <a href="#company">Company</a>
              <a href="#faq">FAQ</a>
            </nav>
            <nav aria-label="Legal documents">
              <h3>Legal</h3>
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms &amp; Conditions</Link>
              <Link href="/delete-account">Delete Account</Link>
            </nav>
          </div>
          <div className="arrival-signature">
            <span className="arrival-wordmark" aria-label="FPL4FLIGHT">
              {"FPL4FLIGHT".split("").map((char, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className={char === "4" ? "wordmark-ch wordmark-four" : "wordmark-ch"}
                  style={{ "--ch-i": index } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
            </span>
            <a className="arrival-top" href="#top" aria-label="Back to top">
              ↑
            </a>
          </div>
          <small>© {new Date().getFullYear()} FPL4FLIGHT. All rights reserved.</small>
        </div>
      </footer>
    </>
  );
}
