"use client";

import { useEffect, useState } from "react";
import { readVaults, type VaultRead } from "../lib/vaults/deposit";

// The read uses the browser wallet client, so it starts after mount.
export function useOpenBatches(): { rows: VaultRead[] | null; error: string | null } {
  const [rows, setRows] = useState<VaultRead[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    readVaults()
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The vault list could not be read.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { rows, error };
}
