"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ProfileRow } from "../repository";
import { deleteUser } from "../actions";
import { CreateUserDialog } from "./create-user-dialog";
import { EditUserDialog } from "./edit-user-dialog";
import { ConfirmDialog } from "@/lib/components/confirm-dialog";
import { useToast } from "@/lib/components/toast";
import { Pagination } from "@/lib/components/pagination";
import { BulkActionsBar } from "@/lib/components/bulk-actions";

interface Props {
  users: ProfileRow[];
  total: number;
  page: number;
  pageSize: number;
}

type UserSortKey = "full_name" | "role" | "created_at";

export function UserList({ users: initialUsers, total, page: initialPage, pageSize: initialPageSize }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [users, setUsers] = useState(initialUsers);
  const [totalUsers, setTotalUsers] = useState(total);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(total / initialPageSize)));
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<ProfileRow | null>(null);
  const [deletingUser, setDeletingUser] = useState<ProfileRow | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sort, setSort] = useState<{ key: UserSortKey; dir: "asc" | "desc" }>({ key: "full_name", dir: "asc" });
  const [reloadCount, setReloadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const firstRequest = useRef(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDelete, setBulkDelete] = useState(false);

  useEffect(() => {
    if (firstRequest.current) {
      firstRequest.current = false;
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort: sort.key,
      direction: sort.dir,
    });
    if (search.trim()) params.set("search", search.trim());
    if (roleFilter) params.set("role", roleFilter);

    setLoading(true);
    fetch(`/api/v1/users?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Failed to load users.");
        return result as { data: ProfileRow[]; total: number; totalPages: number };
      })
      .then((result) => {
        setUsers(result.data);
        setTotalUsers(result.total);
        setTotalPages(Math.max(1, result.totalPages));
        setActionError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setActionError(error instanceof Error ? error.message : "Failed to load users.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [page, pageSize, search, roleFilter, sort, reloadCount]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginated = users;

  function toggleSort(key: UserSortKey) {
    setSort((previous) => ({
      key,
      dir: previous.key === key && previous.dir === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  }

  async function handleDelete() {
    if (!deletingUser) return;
    setActionError(null);
    const result = await deleteUser(deletingUser.id);
    if (result.error) {
      setActionError(result.error);
      toast(result.error, "error");
    } else {
      setSelected((prev) => { const s = new Set(prev); s.delete(deletingUser.id); return s; });
      toast("User deleted successfully");
      setReloadCount((value) => value + 1);
      router.refresh();
    }
    setDeletingUser(null);
  }

  const handleBulkDelete = async () => {
    const ids = [...selected];
    // Concurrency-limited deletes (5 at a time) to avoid hammering the API.
    const results: PromiseSettledResult<{ error?: string | null }>[] = [];
    for (let i = 0; i < ids.length; i += 5) {
      const batch = ids.slice(i, i + 5);
      const settled = await Promise.allSettled(batch.map((id) => deleteUser(id)));
      results.push(...settled);
    }
    const succeededIds = new Set(
      ids.filter((_, i) => results[i]?.status === "fulfilled" && !(results[i] as PromiseFulfilledResult<{ error?: string | null }>).value?.error),
    );
    const success = succeededIds.size;
    setSelected((prev) => new Set([...prev].filter((id) => !succeededIds.has(id))));
    toast(`${success} of ${ids.length} users deleted`);
    setBulkDelete(false);
    setReloadCount((value) => value + 1);
    router.refresh();
  };

  const handleSave = useCallback((updated: ProfileRow) => {
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    setEditingUser(null);
    toast("User updated successfully");
    setReloadCount((value) => value + 1);
    router.refresh();
  }, [router, toast]);

  const handleCreated = useCallback(() => {
    setPage(1);
    setReloadCount((value) => value + 1);
    toast("User created successfully");
    router.refresh();
  }, [router, toast]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => { const s = new Set(prev); if (s.has(id)) s.delete(id); else s.add(id); return s; });
  };

  const toggleAll = () => {
    const allPageSelected = paginated.length > 0 && paginated.every((user) => selected.has(user.id));
    setSelected((previous) => {
      const next = new Set(previous);
      paginated.forEach((user) => {
        if (allPageSelected) next.delete(user.id);
        else next.add(user.id);
      });
      return next;
    });
  };

  const sortIcon = (key: string) => {
    if (sort.key !== key) return null;
    return <span className="ml-1 inline-block">{sort.dir === "asc" ? "▲" : "▼"}</span>;
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-runway-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
          <input type="text" placeholder="Search by name..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full rounded-xl border border-runway-300 bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm transition-colors focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400" />
          </div>
          <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-runway-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400">
            <option value="">All roles</option>
            <option value="pilot">Pilots</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <CreateUserDialog onCreated={handleCreated} />
      </div>

      {actionError && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{actionError}</div>
      )}

      <BulkActionsBar selectedCount={selected.size} onDeleteSelected={() => setBulkDelete(true)} onClear={() => setSelected(new Set())} />

      <div className="overflow-hidden rounded-2xl border border-runway-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-runway-200">
            <thead className="bg-runway-50">
              <tr>
                <th className="w-10 px-4 py-3.5 text-left">
                  <input type="checkbox" checked={paginated.length > 0 && paginated.every((user) => selected.has(user.id))} onChange={toggleAll} className="rounded border-runway-300 text-brand-600 focus:ring-brand-500" />
                </th>
                <th className="cursor-pointer px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500 hover:text-runway-900" onClick={() => toggleSort("full_name")}>
                  User{sortIcon("full_name")}
                </th>
                <th className="cursor-pointer px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500 hover:text-runway-900" onClick={() => toggleSort("role")}>
                  Role{sortIcon("role")}
                </th>
                <th className="cursor-pointer px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500 hover:text-runway-900" onClick={() => toggleSort("created_at")}>
                  Joined{sortIcon("created_at")}
                </th>
                <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-runway-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-runway-100">
              {paginated.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-runway-400">
                  {search || roleFilter ? "No users match your search." : "No users yet."}
                </td></tr>
              )}
              {paginated.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-runway-50">
                  <td className="px-4 py-3.5">
                    <input type="checkbox" checked={selected.has(user.id)} onChange={() => toggleSelect(user.id)} className="rounded border-runway-300 text-brand-600 focus:ring-brand-500" />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-bold text-white shadow-sm">
                        {user.full_name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <Link href={`/users/${user.id}`} className="text-sm font-semibold text-runway-900 hover:text-brand-600 transition-colors">
                          {user.full_name}
                        </Link>
                        <p className="text-xs text-runway-400 font-mono">{user.id.slice(0, 8)}…</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${user.role === "admin" ? "bg-purple-100 text-purple-700 ring-1 ring-purple-200" : "bg-blue-100 text-blue-700 ring-1 ring-blue-200"}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-runway-500">
                    {new Date(user.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td className="px-4 py-3.5 text-right text-sm">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setEditingUser(user)} className="rounded-lg border border-runway-300 px-3 py-1.5 text-xs font-medium text-runway-700 transition-colors hover:bg-runway-50 hover:border-runway-400">Edit</button>
                      <button onClick={() => setDeletingUser(user)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && <p role="status" className="px-4 py-2 text-xs text-runway-500">Loading users…</p>}
        <Pagination page={page} totalPages={totalPages} totalItems={totalUsers} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} alwaysVisible />
      </div>

      {editingUser && (
        <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} onSave={handleSave} />
      )}

      {deletingUser && (
        <ConfirmDialog title="Delete User" message={`Are you sure you want to delete ${deletingUser.full_name}?`} onConfirm={handleDelete} onCancel={() => setDeletingUser(null)} />
      )}

      {bulkDelete && (
        <ConfirmDialog title="Delete Selected" message={`Delete ${selected.size} users?`} confirmLabel={`Delete ${selected.size}`} onConfirm={handleBulkDelete} onCancel={() => setBulkDelete(false)} />
      )}
    </div>
  );
}
