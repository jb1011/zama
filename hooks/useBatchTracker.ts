"use client";

import { useEffect, useState } from "react";
import type { Address, Hex } from "viem";
import type { Batch } from "@zama-fhe/sdk/vaults";
import { claimTracked, quitTracked, readOpenPositions, type UserDeposit } from "../lib/vaults/track";

export type OpenPosition = {
  deposit: UserDeposit;
  batch: Batch;
  claimTx: Hex | null;
};

type TrackStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "ready"; positions: OpenPosition[] };

export function useBatchTracker(account: Address | null): {
  status: TrackStatus;
  now: number;
  busyId: string | null;
  actionError: string | null;
  claimHash: Hex | null;
  quitHash: Hex | null;
  localClaims: Record<string, Hex>;
  claim: (position: OpenPosition) => Promise<void>;
  quit: (position: OpenPosition) => Promise<void>;
} {
  const watchKey = account ?? "";
  const [seen, setSeen] = useState(watchKey);
  const [status, setStatus] = useState<TrackStatus>({ kind: "idle" });
  const [generation, setGeneration] = useState(0);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [claimHash, setClaimHash] = useState<Hex | null>(null);
  const [quitHash, setQuitHash] = useState<Hex | null>(null);
  const [localClaims, setLocalClaims] = useState<Record<string, Hex>>({});

  if (watchKey !== seen) {
    setSeen(watchKey);
    setStatus(account ? { kind: "loading" } : { kind: "idle" });
    setActionError(null);
  }

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    readOpenPositions(account)
      .then((positions) => {
        if (cancelled) return;
        setStatus(positions.length === 0 ? { kind: "empty" } : { kind: "ready", positions });
      })
      .catch((cause: unknown) => {
        if (!cancelled) setStatus({ kind: "error", message: cause instanceof Error ? cause.message : "The positions could not be read." });
      });
    return () => {
      cancelled = true;
    };
  }, [account, generation]);

  const pending = status.kind === "ready" && status.positions.some((position) => position.batch.state === "pending");
  const waiting = status.kind === "ready" && status.positions.some((position) => position.batch.state === "pending" || position.batch.state === "dispatched");

  useEffect(() => {
    if (!pending) return;
    const id = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [pending]);

  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => setGeneration((value) => value + 1), 20_000);
    return () => window.clearInterval(id);
  }, [waiting]);

  async function run(kind: "claim" | "quit", position: OpenPosition) {
    if (!account) return;
    const id = positionKey(position.deposit);
    setBusyId(id);
    setActionError(null);
    try {
      const hash = kind === "claim" ? await claimTracked(account, position.deposit.ref) : await quitTracked(account, position.deposit.ref);
      if (kind === "claim") {
        setClaimHash(hash);
        setLocalClaims((prev) => ({ ...prev, [id]: hash }));
      } else setQuitHash(hash);
      setGeneration((value) => value + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "The wallet rejected the request.");
    } finally {
      setBusyId(null);
    }
  }

  return {
    status,
    now,
    busyId,
    actionError,
    claimHash,
    quitHash,
    localClaims,
    claim: (position) => run("claim", position),
    quit: (position) => run("quit", position),
  };
}

export function positionKey(deposit: UserDeposit): string {
  return `${deposit.vaultId}:${deposit.ref.batchId}`;
}
