"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { signIn, verifySignInCode, type SignInState } from "@/features/auth/actions";

function MailIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="M3 6l7 5.5L17 6M4 15h12a1 1 0 001-1V6a1 1 0 00-1-1H4a1 1 0 00-1 1v8a1 1 0 001 1z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="M5 9V6a5 5 0 0110 0v3M4 9h12a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6a1 1 0 011-1z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="M10 4C5 4 1 10 1 10s4 6 9 6 9-6 9-6-4-6-9-6z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path
        d="M2 2l16 16M7.5 7.5A4 4 0 0114 11M4.5 6.5A7 7 0 001 10s1.5 3 4 5m7-6a4 4 0 01-4.5 4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 14a4 4 0 01-4-4m0 0l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0 text-red-400"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function SubmitButton({ disabled, label = "Sign in to dashboard" }: { disabled: boolean; label?: string }) {
  const { pending } = useFormStatus();
  const isLoading = pending || disabled;
  return (
    <button
      type="submit"
      disabled={isLoading}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isLoading ? (
        <>
          <Spinner />
          Signing in…
        </>
      ) : (
        label
      )}
    </button>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [codeRequired, setCodeRequired] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    let state: SignInState;
    try {
      state = codeRequired
        ? await verifySignInCode(String(formData.get("code") ?? ""))
        : await signIn({ error: null, success: false }, formData);
    } catch {
      state = { error: "Could not sign in. Check your connection and try again.", success: false };
    }

    setPending(false);

    if (state.error) {
      setError(state.error);
    } else if (state.codeRequired) {
      setCodeRequired(true);
    } else {
      const redirect = searchParams.get("redirect");
      const safe =
        redirect && redirect.startsWith("/") && !redirect.startsWith("//") ? redirect : "/";
      router.push(safe);
    }
  }

  const alert = error && (
    <div
      id="login-error"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      role="alert"
    >
      <AlertIcon />
      <span>{error}</span>
    </div>
  );

  if (codeRequired) {
    return (
      <form
        key="code"
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="space-y-5"
        noValidate
      >
        <div>
          <label htmlFor="code" className="block text-sm font-medium text-runway-700 mb-1.5">
            Authenticator code
          </label>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            autoFocus
            aria-describedby={error ? "code-help login-error" : "code-help"}
            aria-invalid={Boolean(error)}
            className="block w-full rounded-lg border border-runway-300 bg-runway-50/60 px-3 py-3.5 text-base tracking-widest text-runway-900 shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <p id="code-help" className="mt-1.5 text-sm text-runway-600">
            Enter the 6-digit code from your authenticator app.
          </p>
        </div>

        {alert}

        <SubmitButton disabled={pending} label="Verify and sign in" />
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setCodeRequired(false);
            setError(null);
          }}
          className="min-h-11 w-full rounded-lg text-sm font-medium text-runway-700 hover:bg-runway-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-60"
        >
          Back to password
        </button>
      </form>
    );
  }

  return (
    <form
      key="password"
      onSubmit={(e) => {
        void handleSubmit(e);
      }}
      className="space-y-5"
      noValidate
    >
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-runway-700 mb-1.5">
          Email address
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-runway-400">
            <MailIcon />
          </div>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            className="block w-full rounded-lg border border-runway-300 bg-runway-50/60 py-3.5 pl-10 pr-3 text-base text-runway-900 placeholder-runway-400 shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-runway-700 mb-1.5">
          Password
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-runway-400">
            <LockIcon />
          </div>
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            className="block w-full rounded-lg border border-runway-300 bg-runway-50/60 py-3.5 pl-10 pr-12 text-base text-runway-900 placeholder-runway-400 shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-runway-400 hover:text-runway-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            aria-pressed={showPassword}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      {alert}

      <SubmitButton disabled={pending} />
    </form>
  );
}
