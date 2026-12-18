"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ChatMessageRow, ChatChannelRow } from "@/features/chat-moderation/repository";
import { deleteMessage, deleteMessages, togglePinMessage, banUser } from "@/features/chat-moderation/actions";
import { Pagination } from "@/lib/components/pagination";

interface Props {
  messages: ChatMessageRow[];
  totalMessages: number;
  channels: ChatChannelRow[];
}

const TYPE_ICONS: Record<string, string> = {
  text: "💬",
  image: "🖼️",
  voice: "🎤",
  location: "📍",
};

const DEFAULT_PAGE_SIZE = 10;

export function ChatModerationPanel({ messages: initial, totalMessages: initialTotal, channels }: Props) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [totalMessages, setTotalMessages] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / DEFAULT_PAGE_SIZE)));
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const firstRequest = useRef(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banModal, setBanModal] = useState<{ userId: string; userName: string } | null>(null);
  const [banReason, setBanReason] = useState("");

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [search, channelFilter, typeFilter]);

  useEffect(() => {
    if (firstRequest.current) {
      firstRequest.current = false;
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (search.trim()) params.set("search", search.trim());
    if (channelFilter) params.set("channel", channelFilter);
    if (typeFilter) params.set("type", typeFilter);

    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/v1/chat-moderation?${params.toString()}`, { signal: controller.signal, cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? "Failed to load chat messages.");
          return result as { data: ChatMessageRow[]; total: number; totalPages: number };
        })
        .then((result) => {
          if (page > Math.max(1, result.totalPages)) {
            setPage(Math.max(1, result.totalPages));
            return;
          }
          setMessages(result.data);
          setTotalMessages(result.total);
          setTotalPages(Math.max(1, result.totalPages));
          setError(null);
        })
        .catch((cause: unknown) => {
          if (cause instanceof Error && cause.name !== "AbortError") {
            setError(cause.message || "Failed to load chat messages.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, search.trim() ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, pageSize, search, channelFilter, typeFilter, reloadCount]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  };

  const visible = messages;
  const allVisibleSelected = visible.length > 0 && visible.every((m) => selected.has(m.id));
  const someVisibleSelected = visible.some((m) => selected.has(m.id));
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  });

  const toggleSelectAllVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visible.forEach((m) => next.delete(m.id));
      } else {
        visible.forEach((m) => next.add(m.id));
      }
      return next;
    });
  };

  async function handleDelete(id: string) {
    setActionLoading(true);
    setError(null);
    const result = await deleteMessage(id);
    if (result.error) setError(result.error);
    else {
      setSelected((prev) => { const s = new Set(prev); s.delete(id); return s; });
      setReloadCount((value) => value + 1);
      router.refresh();
    }
    setActionLoading(false);
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return;
    if (!confirm(`Delete ${selected.size} messages? This cannot be undone.`)) return;
    setActionLoading(true);
    setError(null);
    const result = await deleteMessages([...selected]);
    if (result.error) setError(result.error);
    else {
      setSelected(new Set());
      setReloadCount((value) => value + 1);
    }
    setActionLoading(false);
    router.refresh();
  }

  async function handleTogglePin(id: string) {
    setActionLoading(true);
    const result = await togglePinMessage(id);
    if (result.error) setError(result.error);
    else {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, is_pinned: result.pinned ?? !m.is_pinned } : m))
      );
    }
    setActionLoading(false);
  }

  async function handleBan() {
    if (!banModal) return;
    setActionLoading(true);
    setError(null);
    const result = await banUser(banModal.userId, banReason);
    if (result.error) setError(result.error);
    setBanModal(null);
    setBanReason("");
    setActionLoading(false);
    router.refresh();
  }

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-runway-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder="Search messages or users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-runway-300 bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm transition-colors focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
          />
        </div>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-xl border border-runway-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
        >
          <option value="">All channels</option>
          {channels.map((ch) => (
            <option key={ch.id} value={ch.id}>#{ch.name}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-runway-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
        >
          <option value="">All types</option>
          <option value="text">Text</option>
          <option value="image">Image</option>
          <option value="voice">Voice</option>
          <option value="location">Location</option>
        </select>
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
          <span className="text-sm font-medium text-brand-700">{selected.size} selected</span>
          <button
            onClick={handleBulkDelete}
            disabled={actionLoading}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            Delete Selected
          </button>
          <button
            onClick={() => setSelected(new Set())}
            className="rounded-lg border border-runway-300 px-3 py-1.5 text-xs font-medium text-runway-600 transition-colors hover:bg-runway-50"
          >
            Clear
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>
      )}

      {/* Messages Table */}
      <div className="overflow-hidden rounded-2xl border border-runway-200 bg-white" aria-busy={loading}>
        {loading && <p role="status" className="px-4 py-2 text-xs text-runway-500">Updating messages…</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-runway-200">
            <thead className="bg-runway-50">
              <tr>
                <th className="w-10 px-4 py-3.5 text-left">
                  <input
                    type="checkbox"
                    ref={headerCheckboxRef}
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="rounded border-runway-300 text-brand-600 focus:ring-brand-500"
                  />
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500">User</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500">Message</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500">Channel</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500">Type</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-runway-500">Time</th>
                <th className="px-4 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-runway-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-runway-100">
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-runway-400">
                    {search || channelFilter || typeFilter ? "No messages match your filters." : "No messages yet."}
                  </td>
                </tr>
              )}
              {visible.map((msg) => (
                <tr key={msg.id} className="transition-colors hover:bg-runway-50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(msg.id)}
                      onChange={() => toggleSelect(msg.id)}
                      className="rounded border-runway-300 text-brand-600 focus:ring-brand-500"
                    />
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-runway-900">
                    {msg.user_name || <span className="font-mono text-runway-400">{msg.user_id.slice(0, 8)}…</span>}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-sm text-runway-700">
                    <div className="flex items-center gap-2">
                      {msg.is_pinned && <span className="text-amber-500" title="Pinned">📌</span>}
                      <span className="truncate">{msg.content || <em className="text-runway-400">[{msg.message_type}]</em>}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-runway-100 px-2.5 py-0.5 text-xs font-medium text-runway-600">
                      #{msg.channel_id}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span title={msg.message_type}>{TYPE_ICONS[msg.message_type] ?? "💬"}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-runway-500">
                    {new Date(msg.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => handleTogglePin(msg.id)}
                        disabled={actionLoading}
                        className="rounded-lg border border-runway-200 px-2.5 py-1.5 text-xs font-medium text-runway-600 transition-colors hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                        title={msg.is_pinned ? "Unpin" : "Pin"}
                      >
                        {msg.is_pinned ? "Unpin" : "Pin"}
                      </button>
                      <button
                        onClick={() => setBanModal({ userId: msg.user_id, userName: msg.user_name ?? msg.user_id.slice(0, 8) })}
                        className="rounded-lg border border-orange-200 px-2.5 py-1.5 text-xs font-medium text-orange-600 transition-colors hover:bg-orange-50"
                        title="Ban user"
                      >
                        Ban
                      </button>
                      <button
                        onClick={() => handleDelete(msg.id)}
                        disabled={actionLoading}
                        className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={totalMessages}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          alwaysVisible
        />
      </div>

      {/* Ban User Modal */}
      {banModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-2 text-lg font-semibold text-runway-900">Ban User from Chat</h2>
            <p className="mb-4 text-sm text-runway-500">
              Ban <strong className="text-runway-800">{banModal.userName}</strong> from all chat channels.
            </p>
            <div className="mb-4">
              <label htmlFor="ban-reason" className="mb-1.5 block text-sm font-medium text-runway-700">Reason</label>
              <textarea
                id="ban-reason"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Reason for ban (optional)..."
                rows={3}
                className="w-full rounded-lg border border-runway-300 px-3 py-2 text-sm shadow-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setBanModal(null); setBanReason(""); }}
                className="rounded-lg px-4 py-2 text-sm font-medium text-runway-700 transition-colors hover:bg-runway-100"
              >
                Cancel
              </button>
              <button
                onClick={handleBan}
                disabled={actionLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? "Banning..." : "Ban User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
