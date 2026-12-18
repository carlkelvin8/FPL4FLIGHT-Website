const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MIN_AVATAR_BYTES = 32;

const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function mimeForExtension(ext: string): string {
  return EXTENSION_TO_MIME[ext] ?? "image/jpeg";
}

export type AvatarValidationError = { reason: string };

/**
 * Client-side avatar validation: MIME allowlist, size bounds, magic-byte sniffing.
 * Server MUST re-encode with sharp to strip EXIF / validate dimensions before storage.
 * All error messages are generic to avoid leaking internals.
 */
export async function validateAvatarFile(file: File): Promise<{ extension: string; mimeType: string } | null> {
  if (!IMAGE_TYPES.has(file.type) || file.size < MIN_AVATAR_BYTES || file.size > MAX_AVATAR_BYTES) return null;
  // Check magic bytes — never trust file.type alone; must match sniffed content
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  } catch {
    return null;
  }
  if (bytes.length < 12) return null;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const webp =
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  // Enforce that declared MIME matches sniffed bytes (prevents polyglot with JPEG header + SVG payload)
  if (file.type === "image/jpeg" && jpeg) return { extension: "jpg", mimeType: mimeForExtension("jpg") };
  if (file.type === "image/png" && png) return { extension: "png", mimeType: mimeForExtension("png") };
  if (file.type === "image/webp" && webp) return { extension: "webp", mimeType: mimeForExtension("webp") };
  return null;
}

/**
 * Generic user-facing message for invalid avatar uploads (no internals leaked).
 */
export function avatarValidationMessage(): string {
  return "Invalid image. Please upload a JPEG, PNG, or WebP under 2 MB.";
}
