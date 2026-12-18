import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AIP_ROOT = path.resolve(
  process.cwd(),
  "../mobile/assets/aip/AIP_Manual_20260709",
);

const ALLOWED_FOLDERS = new Set(["Part 1 - GEN", "Part 2 - ENR", "Part 3 - AD"]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    await requireAdminUser();
    const segments = (await params).path;
    const folder = segments[0];
    const filename = segments[1];
    if (
      segments.length !== 2 ||
      typeof folder !== "string" ||
      typeof filename !== "string" ||
      !ALLOWED_FOLDERS.has(folder) ||
      !filename.toLowerCase().endsWith(".pdf") ||
      filename.includes("/") ||
      filename.includes("\\") ||
      filename === "." ||
      filename === ".."
    ) {
      return NextResponse.json({ error: "Invalid AIP document path." }, { status: 400 });
    }

    const filePath = path.resolve(AIP_ROOT, folder, filename);
    if (!filePath.startsWith(`${AIP_ROOT}${path.sep}`)) {
      return NextResponse.json({ error: "Invalid AIP document path." }, { status: 400 });
    }

    try {
      const metadata = await stat(filePath);
      if (!metadata.isFile()) {
        return NextResponse.json({ error: "AIP document not found." }, { status: 404 });
      }
      const file = await readFile(filePath);
      return new Response(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Length": String(file.byteLength),
          "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(filename)}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        return NextResponse.json({ error: "AIP document not found." }, { status: 404 });
      }
      throw error;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json({ error: message }, { status: message === "Forbidden" ? 403 : 500 });
  }
}
