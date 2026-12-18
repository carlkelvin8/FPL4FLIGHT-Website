"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { BannedUserRow } from "@/features/chat-moderation/repository";
import { unbanUser } from "@/features/chat-moderation/actions";

interface Props {
  /** Null when the list could not be loaded. */
  users: BannedUserRow[] | null;
}

export function BannedUsers({ users }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function handleUnban(userId: string, name: string) {
    if (!confirm(`Unban ${name}? They will be able to post in chat again.`)) return;
    setPendingId(userId);
    setMessage(null);
    try {
      const result = await unbanUser(userId);
      setMessage(result.error ? { text: result.error, failed: true } : { text: `${name} can post in chat again.`, failed: false });
      if (!result.error) router.refresh();
    } catch {
      setMessage({ text: "Could not unban this user. Check your connection and try again.", failed: true });
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section aria-labelledby="banned-users-heading" className="rounded-2xl border border-runway-200 bg-white p-5">
      <h2 id="banned-users-heading" className="text-lg font-semibold text-runway-900">Banned users</h2>
      {message ? (
        <p role={message.failed ? "alert" : "status"} className={`mt-3 rounded-lg p-3 text-sm ${message.failed ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>
          {message.text}
        </p>
      ) : null}
      {users === null ? (
        <p role="alert" className="mt-3 text-sm text-red-700">Could not load banned users. Refresh the page to try again.</p>
      ) : users.length === 0 ? (
        <p className="mt-3 text-sm text-runway-500">No one is banned from chat.</p>
      ) : (
        <ul className="mt-3 max-h-96 divide-y divide-runway-100 overflow-y-auto">
          {users.map((user) => {
            const name = user.user_name || `${user.user_id.slice(0, 8)}…`;
            return (
              <li key={user.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-runway-900">{name}</p>
                  <p className="break-words text-sm text-runway-500">
                    Banned {new Date(user.banned_at).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "Asia/Manila" })}
                    {user.reason ? `: ${user.reason}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnban(user.user_id, name)}
                  disabled={pendingId !== null}
                  aria-label={`Unban ${name}`}
                  className="min-h-11 shrink-0 rounded-lg border border-runway-300 px-4 py-2 text-sm font-medium text-runway-700 transition-colors hover:bg-runway-50 disabled:opacity-50"
                >
                  {pendingId === user.user_id ? "Unbanning..." : "Unban"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
