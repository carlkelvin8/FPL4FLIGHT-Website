import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createSupabaseServerClient, supabaseConfigured } from "@/lib/supabase/server";

export const AIP_FOLDERS = ["Part_1_-_GEN", "Part_2_-_ENR", "Part_3_-_AD"] as const;
const MOBILE_AIP_ROOT = path.resolve(
  process.cwd(),
  "../mobile/assets/aip/AIP_Manual_20260709",
);

const MOBILE_FOLDERS = [
  { name: "Part 1 - GEN", storage: "Part_1_-_GEN", label: "GEN - General" },
  { name: "Part 2 - ENR", storage: "Part_2_-_ENR", label: "ENR - En Route" },
  { name: "Part 3 - AD", storage: "Part_3_-_AD", label: "AD - Aerodromes" },
] as const;

export interface AipDocument {
  id: string;
  name: string;
  path: string;
  folder: string;
  folderLabel: string;
  title: string;
  size: number;
  updated_at: string | null;
  /**
   * Time-limited signed URL for opening the file. The `aip-docs` bucket is
   * private, so public `/storage/v1/object/public/...` links 404 — the signed
   * URL is generated server-side here. Null when signing fails; the document
   * remains listed for management but cannot be viewed.
   */
  url: string | null;
  isBundled: boolean;
}

const FOLDER_LABELS: Record<string, string> = {
  "Part_1_-_GEN": "GEN - General",
  "Part_2_-_ENR": "ENR - En Route",
  "Part_3_-_AD": "AD - Aerodromes",
};

function documentTitle(fileName: string): string {
  return fileName
    .replace(/_/g, " ")
    .replace(/\.pdf$/i, "")
    .replace(/\s+-\s+/g, " – ");
}

function canonicalTitle(fileName: string): string {
  return documentTitle(fileName)
    .replace(/-[a-f0-9]{12}$/i, "")
    .trim()
    .toLowerCase();
}

export class AipRepository {
  async listDocuments(): Promise<AipDocument[]> {
    const bundled = await Promise.all(
      MOBILE_FOLDERS.map(async (folder) => {
        const directory = path.join(MOBILE_AIP_ROOT, folder.name);
        let entries;
        try {
          entries = await readdir(directory, { withFileTypes: true });
        } catch {
          return [];
        }

        return Promise.all(
          entries
            .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".pdf"))
            .map(async (file) => {
              const filePath = path.join(directory, file.name);
              const metadata = await stat(filePath);
              const url = `/api/aip/${encodeURIComponent(folder.name)}/${encodeURIComponent(file.name)}`;
              return {
                id: `mobile:${folder.name}/${file.name}`,
                name: file.name,
                path: `${folder.storage}/${file.name}`,
                folder: folder.storage,
                folderLabel: folder.label,
                title: documentTitle(file.name),
                size: metadata.size,
                updated_at: metadata.mtime.toISOString(),
                url,
                isBundled: true,
              } satisfies AipDocument;
            }),
        );
      }),
    ).then((groups) => groups.flat());

    if (!supabaseConfigured()) return bundled;

    try {
      const supabase = createSupabaseServerClient();
      const documentsByFolder = await Promise.all(
        AIP_FOLDERS.map(async (folder) => {
          const { data, error } = await supabase.storage
            .from("aip-docs")
            .list(folder, { limit: 1000, sortBy: { column: "name", order: "asc" } });

          if (error) throw new Error(error.message);
          const files = (data ?? []).filter((file) => file.name.toLowerCase().endsWith(".pdf"));
          if (!files.length) return [];

          const { data: signedUrls, error: signedError } = await supabase.storage
            .from("aip-docs")
            .createSignedUrls(
              files.map((file) => `${folder}/${file.name}`),
              60 * 60,
            );
          if (signedError) throw new Error(signedError.message);

          return files.map((file, index) => {
            const storagePath = `${folder}/${file.name}`;
            return {
              id: file.id ?? storagePath,
              name: file.name,
              path: storagePath,
              folder,
              folderLabel: FOLDER_LABELS[folder] ?? folder,
              title: documentTitle(file.name),
              size: file.metadata?.size ?? 0,
              updated_at: file.updated_at ?? null,
              url: signedUrls?.[index]?.signedUrl ?? null,
              isBundled: false,
            } satisfies AipDocument;
          });
        }),
      );
      const documents = documentsByFolder.flat();

      const storageByDocument = new Map(
        documents.map((doc) => [`${doc.folder}:${canonicalTitle(doc.name)}`, doc]),
      );
      const merged: AipDocument[] = bundled.map((doc) => {
        const cloudCopy = storageByDocument.get(`${doc.folder}:${canonicalTitle(doc.name)}`);
        if (!cloudCopy) return doc;
        storageByDocument.delete(`${doc.folder}:${canonicalTitle(doc.name)}`);
        return { ...doc, url: cloudCopy.url, updated_at: cloudCopy.updated_at };
      });
      merged.push(...storageByDocument.values());

      return merged.sort((a, b) => {
        const folderOrder = (f: string) => AIP_FOLDERS.indexOf(f as (typeof AIP_FOLDERS)[number]);
        if (folderOrder(a.folder) !== folderOrder(b.folder)) {
          return folderOrder(a.folder) - folderOrder(b.folder);
        }
        return a.title.localeCompare(b.title);
      });
    } catch {
      // Keep the mobile's bundled reference available if Storage is offline or
      // its bucket is not populated yet.
      return bundled;
    }
  }

  async deleteDocument(path: string): Promise<void> {
    const { error } = await createSupabaseServerClient().storage.from("aip-docs").remove([path]);
    if (error) throw new Error(error.message);
  }
}
