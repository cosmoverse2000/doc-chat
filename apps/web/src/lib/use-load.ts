"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ApiError } from "@/lib/http";

// Loads on mount and on refresh(); a 401 sends the user to the login page.
// `load` must be a stable reference (a module-level function).
export function useLoad<T>(load: () => Promise<T>, failMessage: string) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.push("/login");
      else setError(failMessage);
    }
  }, [load, failMessage, router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, error, setError, refresh };
}
