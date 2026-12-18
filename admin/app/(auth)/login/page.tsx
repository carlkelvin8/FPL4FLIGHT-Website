import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import logoImage from "@/public/logo.png";

import { LoginForm } from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign In" };

function FlightPath() {
  return (
    <svg className={styles.flightPath} viewBox="0 0 640 520" fill="none" aria-hidden="true">
      <defs>
        <pattern id="navigation-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" stroke="#9ab9df" strokeOpacity=".12" />
        </pattern>
        <linearGradient
          id="route-color"
          x1="130"
          y1="400"
          x2="510"
          y2="130"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#456ca6" />
          <stop offset="1" stopColor="#9fe1ff" />
        </linearGradient>
      </defs>
      <rect width="640" height="520" fill="url(#navigation-grid)" />
      <g stroke="#94b5df" strokeOpacity=".16">
        <circle cx="365" cy="240" r="170" />
        <circle cx="365" cy="240" r="115" />
        <path d="M365 40v400M165 240h400M0 440l640-300M60 0l340 520" />
        <path d="m50 310 70-35 70 10 35-55 90 25 55-45 70 10 45-65 90-10" strokeDasharray="4 7" />
      </g>
      <path
        d="M113 400C270 410 210 205 365 240S477 176 520 112"
        stroke="url(#route-color)"
        strokeWidth="2.5"
      />
      <circle cx="113" cy="400" r="7" fill="#122c55" stroke="#a5d9fb" strokeWidth="2" />
      <circle cx="365" cy="240" r="5" fill="#b5e5ff" />
      <circle cx="365" cy="240" r="13" stroke="#b5e5ff" strokeOpacity=".4" />
      <g transform="translate(520 112) rotate(28)">
        <path
          d="m0-23 5 18 18 11v5L5 5 4 19l6 5v3L0 24l-10 3v-3l6-5L-5 5l-18 6V6L-5-5Z"
          fill="#e0f3ff"
        />
      </g>
      <g fill="#9eb9dc" fontFamily="ui-monospace, monospace" fontSize="10" letterSpacing="2">
        <text x="90" y="430">
          DEPARTURE
        </text>
        <text x="384" y="267">
          EN ROUTE
        </text>
      </g>
    </svg>
  );
}

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <section className={styles.brandPanel} aria-label="FPL4FLIGHT administration">
        <Link href="/home" className={styles.brand} aria-label="FPL4FLIGHT home">
          <span className={styles.logo}>
            <Image src={logoImage} alt="" width={48} height={48} />
          </span>
          <span>
            FPL4FLIGHT<span className={styles.brandSubtitle}>Administration</span>
          </span>
        </Link>
        <div className={styles.brandContent}>
          <span className={styles.sectionLabel}>
            <span />
            Your operations, connected
          </span>
          <h2>
            A clearer view.
            <br />A smoother flight.
          </h2>
          <p>Bring your pilots, flight records, and paperwork together in one place.</p>
          <FlightPath />
        </div>
        <div className={styles.brandFooter}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" />
            <path d="m8 12 3 3 5-6" />
          </svg>
          Built for the people behind every flight.
        </div>
      </section>
      <section className={styles.signInPanel} aria-labelledby="login-heading">
        <div className={styles.topBar}>
          <span className={styles.accessBadge}>
            <span />
            Admin portal
          </span>
          <Link href="/home" className={styles.backLink}>
            Back to website <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className={styles.formWrap}>
          <div className={styles.formIcon} aria-hidden="true">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect x="5" y="10" width="14" height="11" rx="3" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" strokeLinecap="round" />
            </svg>
          </div>
          <h1 id="login-heading">Welcome back.</h1>
          <p className={styles.intro}>Sign in to manage your flight operations.</p>
          <Suspense
            fallback={
              <div className={styles.loading} role="status">
                Loading sign-in form…
              </div>
            }
          >
            <LoginForm />
          </Suspense>
          <div className={styles.accessNote}>
            <span className={styles.noteLine} />
            <p>
              Access is limited to authorized administrators.
              <br />
              Need access? Contact your organization administrator.
            </p>
          </div>
        </div>
        <footer className={styles.footer}>
          <span>© {new Date().getFullYear()} FPL4FLIGHT</span>
          <div>
            <Link href="/legal/privacy">Privacy</Link>
            <Link href="/legal/terms">Terms</Link>
          </div>
        </footer>
      </section>
    </main>
  );
}
