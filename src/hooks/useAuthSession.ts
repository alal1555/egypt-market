"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { getSessionUser, signOutSafely } from "@/lib/auth-client";

export function useAuthSession() {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchRole = (userId: string, fallbackName?: string | null) => {
      void supabase
        .from("profiles")
        .select("role, full_name")
        .eq("id", userId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (cancelled || error) return;
          if (data?.role) setUserRole(data.role);
          const name = data?.full_name?.trim() || fallbackName?.trim() || null;
          setDisplayName(name);
        });
    };

    void getSessionUser().then((sessionUser) => {
      if (cancelled) return;
      setUser(sessionUser);
      if (sessionUser) fetchRole(sessionUser.id, sessionUser.user_metadata?.full_name);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);

      if (currentUser) {
        // Never async/await here — it can deadlock signOut/getSession.
        setTimeout(() => {
          if (!cancelled) fetchRole(currentUser.id, currentUser.user_metadata?.full_name);
        }, 0);
      } else {
        setUserRole(null);
        setDisplayName(null);
      }
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const logout = useCallback(async () => {
    setLoggingOut(true);
    setUser(null);
    setUserRole(null);
    setDisplayName(null);
    try {
      await signOutSafely();
    } finally {
      setLoggingOut(false);
    }
  }, []);

  return { user, userRole, displayName, loggingOut, logout };
}
