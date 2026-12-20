"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useUnreadNotificationsCount(userId: string | undefined) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) {
      setCount(0);
      return;
    }
    let cancelled = false;
    const load = () => {
      void supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null)
        .then(({ count: next }) => {
          if (!cancelled) setCount(next ?? 0);
        });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [userId]);

  return count;
}
