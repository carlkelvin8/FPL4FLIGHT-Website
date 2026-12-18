import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "FPL4FLIGHT Privacy Policy — how we collect, use, and protect your data.",
};

const sections = [
  {
    title: "1. Information We Collect",
    body: `We collect information you provide directly:
• Account information (email, name)
• Aircraft registration data
• Flight planning data and form submissions
• Chat content and media you choose to share
• Device information needed for app functionality and security
• Sanitized crash and diagnostic details, such as the affected screen, app version, and device platform`,
  },
  {
    title: "2. Location Data",
    body: `The Map uses foreground location to display your position. Live Track can collect location in the background only after you start a tracking session and grant permission; track points are stored locally on your device. A location is sent to the chat service only when you explicitly choose Share Location.`,
  },
  {
    title: "3. How We Use Your Information",
    body: `We use collected information to:
• Provide and maintain the App
• Sync your data across devices
• Diagnose crashes and improve our services
• Send important service notifications
• Ensure account security`,
  },
  {
    title: "4. Data Storage & Security",
    body: `Your data is stored securely using industry-standard encryption. We use Supabase for data storage with Row Level Security ensuring only you can access your own data. We do not sell or rent your personal information to third parties.`,
  },
  {
    title: "5. Data Sharing",
    body: `We do not share your personal data with third parties except:
• When required by law
• To protect our rights or safety
• With your explicit consent
• With service providers who assist in operating the App (under strict confidentiality)`,
  },
  {
    title: "6. Your Rights",
    body: `You have the right to:
• Access your personal data
• Correct inaccurate data
• Request deletion of your data
• Export your data
• Withdraw consent at any time`,
  },
  {
    title: "7. Data Retention",
    body: `We retain account data while your account is active. When you request account deletion, cloud account data is removed through the deletion workflow, subject to limited security, legal, and backup-retention requirements. Locally stored files and track history can remain on a device until the App or its data is removed.`,
  },
  {
    title: "8. Children's Privacy",
    body: `FPL4FLIGHT is not intended for use by individuals under the age of 18. We do not knowingly collect personal information from children.`,
  },
  {
    title: "9. Contact Us",
    body: `For privacy-related inquiries, contact our Data Protection Officer at privacy@fpl4flight.io`,
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Link href="/home" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-brand-600 transition hover:text-brand-700">
          ← Back to FPL4FLIGHT
        </Link>

        <h1 className="mb-2 text-3xl font-extrabold text-runway-900">Privacy Policy</h1>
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
