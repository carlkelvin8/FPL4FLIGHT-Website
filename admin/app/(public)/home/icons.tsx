import type { CSSProperties, ReactNode } from "react";

export type IconName =
  | "plane"
  | "document"
  | "chat"
  | "map"
  | "clipboard"
  | "bolt"
  | "wrench"
  | "edit"
  | "camera"
  | "lock"
  | "graduation"
  | "users"
  | "cloud"
  | "alert"
  | "chart"
  | "scale"
  | "compass"
  | "book"
  | "clock"
  | "check"
  | "x"
  | "sparkle"
  | "star";

/**
 * Lightweight stroke icon set (24×24 viewBox) shared across the landing page.
 * Each path can override fill/stroke for filled icons (bolt, sparkle, star).
 */
const icons: Record<IconName, ReactNode> = {
  plane: (
    <path d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
  ),
  document: (
    <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  ),
  chat: (
    <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
  ),
  map: (
    <path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
  ),
  clipboard: (
    <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
  ),
  bolt: (
    <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" stroke="none" />
  ),
  wrench: (
    <path d="M11.42 15.17L17.25 21.06 21.07 17.24 15.25 11.42M12.42 4.58L10.17 2.33a1.996 1.996 0 00-2.82 0L2.83 6.92c-.78.78-.78 2.05 0 2.83l4.25 4.25 2.24 2.24c.78.78 2.05.78 2.83 0l4.59-4.59a1.996 1.996 0 000-2.82l-2.32-2.25zM5.5 18.5l-2.5 2.5" />
  ),
  edit: (
    <path d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
  ),
  camera: (
    <>
      <path d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </>
  ),
  lock: (
    <path d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
  ),
  graduation: (
    <path d="M12 14l9-5-9-5-9 5 9 5zm0 0v6m-7-4v-4m14 4v-4" />
  ),
  users: (
    <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
  ),
  cloud: (
    <path d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" />
  ),
  alert: (
    <path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
  ),
  chart: (
    <path d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
  ),
  scale: (
    <path d="M3 6l9 6 9-6-9-6-9 6zm0 0v12m0 0l9 6 9-6m-18 0l-1.5 6m19.5-6l1.5 6M3 18h18" />
  ),
  compass: (
    <path d="M12 3a9 9 0 100 18 9 9 0 000-18zm3.5 5.5l-2 6-6 2 2-6 6-2z" />
  ),
  book: (
    <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  ),
  clock: (
    <path d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
  ),
  check: (
    <path d="M5 13l4 4L19 7" />
  ),
  x: (
    <path d="M6 18L18 6M6 6l12 12" />
  ),
  sparkle: (
    <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" fill="currentColor" stroke="none" />
  ),
  star: (
    <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" fill="currentColor" stroke="none" />
  ),
};

interface IconProps {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}

export function Icon({ name, className, style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      style={style}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

export function Stars({ size = "h-4 w-4" }: { size?: string }) {
  return (
    <span className="flex items-center gap-0.5 text-amber-500">
      {Array.from({ length: 5 }).map((_, i) => (
        <Icon key={i} name="star" className={size} />
      ))}
    </span>
  );
}
