export async function deleteSelected(ids: Iterable<string>, remove: (id: string) => Promise<boolean>) {
  const deleted = new Set<string>();
  const failed = new Set<string>();
  for (const id of ids) {
    try {
      (await remove(id) ? deleted : failed).add(id);
    } catch {
      failed.add(id);
    }
  }
  return { deleted, failed };
}
