import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "FPL4FLIGHT Terms of Service — terms governing the use of the FPL4FLIGHT aviation application.",
};

const sections = [
  {
    title: "1. Acceptance of Terms",
    body: `By accessing or using FPL4FLIGHT ("the App"), you agree to be bound by these Terms of Service. If you do not agree to these terms, do not use the App.`,
  },
  {
    title: "2. Description of Service",
    body: `FPL4FLIGHT provides digital flight planning tools, aircraft management, and form submission services for aviation professionals. The App is intended as a supplementary tool and must not be used as the sole source for flight-critical decisions.`,
  },
  {
    title: "3. User Accounts",
    body: `You are responsible for maintaining the confidentiality of your account credentials. You agree to notify us immediately of any unauthorized use of your account. You must provide accurate and complete information when creating an account.`,
  },
  {
    title: "4. Acceptable Use",
    body: `You agree not to:\n• Use the App for any unlawful purpose\n• Attempt to gain unauthorized access to any systems\n• Transmit any harmful or malicious code\n• Interfere with other users' use of the App\n• Use the App's navigation features for actual flight operations`,
  },
  {
    title: "5. Intellectual Property",
    body: `All content, features, and functionality of FPL4FLIGHT are owned by FPL4FLIGHT and are protected by international copyright, trademark, and other intellectual property laws.`,
  },
  {
    title: "6. Disclaimer",
    body: `THE APP IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND. FPL4FLIGHT DOES NOT GUARANTEE THE ACCURACY, COMPLETENESS, OR RELIABILITY OF ANY INFORMATION PROVIDED THROUGH THE APP. THE MAP AND NAVIGATION FEATURES MUST NOT BE USED FOR REAL FLIGHT OPERATIONS.`,
  },
  {
    title: "7. Limitation of Liability",
    body: `FPL4FLIGHT shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the App, including but not limited to loss of data, revenue, or profits.`,
  },
  {
    title: "8. Changes to Terms",
    body: `We reserve the right to modify these terms at any time. Continued use of the App after changes constitutes acceptance of the revised terms. We will notify users of significant changes via the App or email.`,
  },
  {
    title: "9. Contact",
    body: `For questions about these Terms, contact us at support@fpl4flight.io`,
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Link href="/home" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-brand-600 transition hover:text-brand-700">
          ← Back to FPL4FLIGHT
        </Link>

        <h1 className="mb-2 text-3xl font-extrabold text-runway-900">Terms of Service</h1>
        <p className="mb-10 text-sm text-runway-400">Last updated: August 19, 2026</p>

        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="mb-2 text-lg font-bold text-runway-900">{s.title}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-runway-600">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-12 border-t border-runway-100 pt-6 text-center text-xs text-runway-400">
          © {new Date().getFullYear()} FPL4FLIGHT. All rights reserved.
        </div>
      </div>
    </div>
  );
}
