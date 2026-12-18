import { NextResponse } from "next/server";
import { createSupabaseServerClient, requireAdminUser } from "@/lib/supabase/server";

async function getUserId(): Promise<string | null> {
  const user = await requireAdminUser().catch(() => null);
  return user?.id ?? null;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function hasValidSignature(bytes: Uint8Array, type: string): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") {
    return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
      .every((value, index) => bytes[index] === value);
  }
  if (type === "image/webp") {
    return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
      && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

export async function POST(req: Request) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData() as unknown as { get(name: string): unknown };
    const file = formData.get("file");
    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const ext = ALLOWED_TYPES.get(file.type);
    if (!ext || file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json({ error: "Avatar must be a JPEG, PNG, or WebP file up to 5 MB" }, { status: 400 });
    }

    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!hasValidSignature(header, file.type)) {
      return NextResponse.json({ error: "File contents do not match the declared image type" }, { status: 400 });
    }

    const fileName = `${userId}/${crypto.randomUUID()}.${ext}`;

    const supabase = createSupabaseServerClient();
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", userId)
      .single();
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(fileName, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: urlData } = supabase.storage
      .from("avatars")
      .getPublicUrl(fileName);

    const avatarUrl = urlData.publicUrl;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", userId);

    if (updateError) {
      await supabase.storage.from("avatars").remove([fileName]);
      return NextResponse.json({ error: "Unable to update avatar" }, { status: 500 });
    }

    const previousPath = existingProfile?.avatar_url?.match(/\/avatars\/(.+)$/)?.[1];
    if (previousPath && previousPath.startsWith(`${userId}/`)) {
      await supabase.storage.from("avatars").remove([previousPath]);
    }

    return NextResponse.json({ data: { avatar_url: avatarUrl } }, { status: 200 });
  } catch (e) {
    console.error("Avatar upload failed", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createSupabaseServerClient();

    const { data: profile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", userId)
      .single();

    if (profile?.avatar_url) {
      const pathMatch = profile.avatar_url.match(/\/avatars\/(.+)$/);
      if (pathMatch?.[1]) {
        await supabase.storage.from("avatars").remove([pathMatch[1]]);
      }
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (e) {
    console.error("Avatar deletion failed", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
