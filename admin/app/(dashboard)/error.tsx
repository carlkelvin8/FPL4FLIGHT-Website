"use client";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center" role="alert">
      <p className="text-sm font-semibold text-red-800">Something went wrong</p>
      <p className="mt-1 text-xs text-red-600">{error.message || "Unexpected error loading this page."}</p>
      <button
        onClick={() => reset()}
        className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
      >
        Try again
      </button>
    </div>
  );
}
