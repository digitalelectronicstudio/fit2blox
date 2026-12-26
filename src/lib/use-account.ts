"use client";

import { useEffect, useState } from "react";

export type AccountUser = { id: string; email?: string | null } | null;

export function useAccount() {
  const [user, setUser] = useState<AccountUser>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/me", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { user?: AccountUser; tokens?: unknown };
      })
      .then((data) => {
        if (!active || !data) return;
        setUser(data.user ?? null);
        setTokens(typeof data.tokens === "number" ? data.tokens : 0);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { user, tokens, loading };
}
