"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export interface AdminSession {
  user: User;
  role: "admin";
}

export function useSession() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const applyUser = (user: User | null) => {
      setSession(user?.app_metadata?.role === "admin" ? { user, role: "admin" } : null);
      setLoading(false);
    };

    void supabase.auth.getUser().then(({ data: { user } }) => {
      applyUser(user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, supabaseSession) => {
        applyUser(supabaseSession?.user ?? null);
      },
    );

    return () => listener?.subscription.unsubscribe();
  }, []);

  return { session, loading };
}
