"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/features/auth/actions";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setError(null);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch {
      setError("Sign out failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={() => { void handleSignOut(); }}
        disabled={pending}
        className="rounded-lg px-3 py-1.5 text-sm font-medium text-runway-600 transition hover:bg-runway-100 hover:text-runway-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:opacity-60"
      >
        {pending ? "Signing out…" : "Sign Out"}
      </button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
