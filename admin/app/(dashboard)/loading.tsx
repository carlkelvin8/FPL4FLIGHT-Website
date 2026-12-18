export default function DashboardLoading() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-runway-300 border-t-brand-500" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
