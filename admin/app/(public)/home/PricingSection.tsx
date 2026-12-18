"use client";

import { formatPeso, FREE_PLAN, monthlyEquivalent, PLAN_LIST, type PlanDefinition } from "@pilotforms/shared";

import { Icon } from "./icons";

interface PlanFeature {
  text: string;
  included: boolean;
}

interface MarketingPlan {
  source: PlanDefinition;
  desc: string;
  cta: string;
  ctaClass: string;
}

const PLAN_COPY: Record<string, MarketingPlan["desc"]> = {
  monthly: "One-time payment for 1 month of Pro",
  six_months: "One-time payment for 6 months of Pro",
  yearly: "One-time payment for 12 months of Pro",
  lifetime: "One payment. Yours forever, updates included.",
};

const plans: MarketingPlan[] = PLAN_LIST.map((source) => ({
  source,
  desc: PLAN_COPY[source.id] ?? source.billingLabel,
  cta: "Get Started",
  ctaClass:
    source.id === "yearly"
      ? "bg-brand-600 text-white hover:bg-brand-700"
      : "bg-runway-100 text-runway-700 hover:bg-runway-200",
}));

const starterFeatures: PlanFeature[] = FREE_PLAN.features.map((text) => ({
  text,
  included: true,
}));

function formatPrice(n: number) {
  return n.toLocaleString("en-PH");
}

export function PricingSection() {
  return (
    <section id="pricing" className="relative overflow-hidden bg-runway-50 py-24 px-6">
      <div className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-brand-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-10 h-72 w-72 rounded-full bg-purple-200/40 blur-3xl" />

      <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.1em] text-brand-600">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
            Pricing
          </span>
          <h2 className="mb-4 text-3xl font-extrabold leading-tight text-runway-900 md:text-4xl">
            Simple, Transparent Pricing
          </h2>
          <p className="text-lg text-runway-500">
            Start free with a 7-day Pro trial. Every paid plan is a one-time payment; renew manually
            when you want to continue.
          </p>
        </div>

        <div className="mb-8 flex flex-col items-center gap-2">
          <span className="rounded-full bg-green-100 px-4 py-1.5 text-xs font-bold text-green-700">
            One-time 7-day free trial on every account
          </span>
          <p className="text-sm text-runway-500">
            Free forever: {starterFeatures.map((f) => f.text).join(" · ")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-stretch xl:grid-cols-4">
          {plans.map(({ source, desc, cta, ctaClass }) => {
            const popular = source.badge === "Most Popular";
            const perMonth = monthlyEquivalent(source);
            const features: PlanFeature[] = source.features.map((text) => ({
              text,
              included: true,
            }));

            return (
              <div
                key={source.id}
                className={`relative flex flex-col rounded-3xl bg-white p-8 transition-all duration-300 hover:-translate-y-1.5 ${
                  popular
                    ? "border-2 border-brand-500 shadow-2xl shadow-brand-600/20"
                    : source.badge === "Best Value"
                      ? "border-2 border-runway-900 shadow-xl"
                      : "border border-runway-200 shadow-sm hover:shadow-xl hover:shadow-runway-200/50"
                }`}
              >
                {source.badge && (
                  <span
                    className={`absolute -top-4 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg ${
                      popular
                        ? "bg-gradient-to-r from-brand-500 to-brand-700 shadow-brand-600/30"
                        : "bg-runway-900 shadow-runway-900/30"
                    }`}
                  >
                    {source.badge}
                  </span>
                )}

                <h3 className="mb-1 text-xl font-bold text-runway-900">{source.name}</h3>
                <p className="mb-6 text-sm text-runway-500">{desc}</p>

                <div className="mb-2 flex items-end gap-1">
                  <span className="text-lg font-bold text-runway-700">₱</span>
                  <span
                    className={`leading-none ${
                      popular
                        ? "bg-gradient-to-r from-brand-600 to-brand-800 bg-clip-text text-transparent"
                        : "text-runway-900"
                    } text-6xl font-black`}
                  >
                    {formatPrice(source.price)}
                  </span>
                  <span className="mb-1 text-sm text-runway-400">{source.periodLabel}</span>
                </div>
                <p className="mb-6 text-sm text-runway-500">{source.billingLabel}</p>
                {perMonth !== null && source.intervalMonths !== 1 && (
                  <p className="mb-4 text-sm font-semibold text-green-600">
                    ≈ {formatPeso(Math.round(perMonth))} per month
                  </p>
                )}
                {source.id === "lifetime" && (
                  <p className="mb-4 text-sm font-semibold text-green-600">
                    Cheaper than 4 years of yearly
                  </p>
                )}

                <ul className="mb-8 flex flex-1 flex-col gap-3.5">
                  {features.map((f) => (
                    <li key={f.text} className="flex items-center gap-3 text-sm text-runway-600">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                        <Icon name="check" className="h-3 w-3" />
                      </span>
                      <span>{f.text}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href="#download"
                  className={`block rounded-xl px-4 py-3 text-center text-sm font-semibold transition ${ctaClass}`}
                >
                  {cta}
                </a>
              </div>
            );
          })}
        </div>

        <p className="mt-8 text-center text-sm text-runway-400">
          All prices in Philippine Peso (₱). Secure payments by PayMongo — GCash, QR Ph and cards.
          Renewals are manual. VAT not included.
        </p>
      </div>
    </section>
  );
}
