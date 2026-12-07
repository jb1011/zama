"use client";

import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { cachedBalance, loadConfidentialBalance, type BalanceReader } from "../lib/balance/session";
import { cachedShare, readShareToken, rememberShare, type ShareMeta } from "../lib/vaults/position";
import { getSigningSdk } from "../lib/zama/config";

export type PositionState =
  | { status: "locked" }
  | { status: "loading" }
  | { status: "decrypted"; amount: bigint; decimals: number; symbol: string }
  | { status: "error"; message: string };

type Request =
  | { account: Address; vaultId: string; status: "loading" }
  | { account: Address; vaultId: string; status: "decrypted"; amount: bigint; decimals: number; symbol: string }
  | { account: Address; vaultId: string; status: "error"; message: string };

export function usePosition(account: Address | null, vaultId: string | null): {
  state: PositionState;
  settled: boolean;
  reveal: () => Promise<void>;
} {
  const [request, setRequest] = useState<Request | null>(null);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const watch = account && vaultId ? `${account}:${vaultId}` : "";

  // The decrypted number lives in this tab. A reload keeps the permit in the browser, so the amount can be read again without a new signature.
  useEffect(() => {
    if (!account || !vaultId) return;
    let cancelled = false;
    readShareToken(vaultId)
      .then((token) => getSigningSdk(account).then((sdk) => sdk.permits.hasPermit([token])))
      .then((stored) => {
        if (cancelled || !stored) return null;
        return loadShownPosition(account, vaultId);
      })
      .then((shown) => {
        if (cancelled || !shown) return;
        setRequest({ account, vaultId, status: "decrypted", ...shown });
      })
      .catch(() => {
        // No stored permit, or the relayer was busy. The button stays.
      })
      .finally(() => {
        if (!cancelled) setCheckedFor(watch);
      });
    return () => {
      cancelled = true;
    };
  }, [account, vaultId, watch]);

  const reveal = useCallback(async () => {
    if (!account || !vaultId) return;
    const known = cachedShare(vaultId);
    const cached = known ? cachedBalance(account, known.token) : undefined;
    if (known && cached !== undefined) return;
    setRequest({ account, vaultId, status: "loading" });
    try {
      const shown = await loadShownPosition(account, vaultId);
      setRequest({ account, vaultId, status: "decrypted", ...shown });
    } catch (cause) {
      setRequest({
        account,
        vaultId,
        status: "error",
        message: cause instanceof Error ? cause.message : "The position could not be decrypted.",
      });
    }
  }, [account, vaultId]);

  const state = view(account, vaultId, request);
  const settled = !vaultId || state.status === "decrypted" || state.status === "error" || checkedFor === watch;
  return { state, settled, reveal };
}

function view(account: Address | null, vaultId: string | null, request: Request | null): PositionState {
  if (!account || !vaultId) return { status: "locked" };
  const known = cachedShare(vaultId);
  const cached = known ? cachedBalance(account, known.token) : undefined;
  if (known && cached !== undefined) {
    return { status: "decrypted", amount: cached, decimals: known.decimals, symbol: known.symbol };
  }
  if (!request || request.account !== account || request.vaultId !== vaultId) return { status: "locked" };
  if (request.status === "loading") return { status: "loading" };
  if (request.status === "error") return { status: "error", message: request.message };
  return { status: "decrypted", amount: request.amount, decimals: request.decimals, symbol: request.symbol };
}

async function loadShownPosition(account: Address, vaultId: string): Promise<{ amount: bigint; decimals: number; symbol: string }> {
  const { meta, reader } = await positionReader(account, vaultId);
  rememberShare(vaultId, meta);
  const amount = await loadConfidentialBalance(account, meta.token, reader);
  return { amount, decimals: meta.decimals, symbol: meta.symbol };
}

async function positionReader(account: Address, vaultId: string): Promise<{ meta: ShareMeta; reader: BalanceReader }> {
  const tokenAddress = await readShareToken(vaultId);
  const sdk = await getSigningSdk(account);
  const token = sdk.createWrappedToken(tokenAddress);
  const [decimals, symbol] = await Promise.all([token.decimals(), token.symbol()]);
  return {
    meta: { token: tokenAddress, decimals, symbol },
    reader: {
      grantPermit: (contracts) => sdk.permits.grantPermit(contracts),
      balanceOf: (owner) => token.balanceOf(owner),
    },
  };
}
