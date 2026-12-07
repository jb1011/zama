"use client";

import { useCallback, useState } from "react";
import type { Address } from "viem";
import { cachedBalance, loadConfidentialBalance, type BalanceReader } from "../lib/balance/session";
import { cUsdc } from "../lib/vaults/catalog";
import { getSigningSdk } from "../lib/zama/config";

export type BalanceState =
  | { status: "locked" }
  | { status: "loading" }
  | { status: "decrypted"; amount: bigint }
  | { status: "error"; message: string };

type Request =
  | { account: Address; status: "loading" }
  | { account: Address; status: "decrypted"; amount: bigint }
  | { account: Address; status: "error"; message: string };

export function useConfidentialBalance(account: Address | null): {
  state: BalanceState;
  reveal: () => Promise<void>;
} {
  const [request, setRequest] = useState<Request | null>(null);

  const reveal = useCallback(async () => {
    if (!account) return;
    const cached = cachedBalance(account, cUsdc);
    if (cached !== undefined) return;
    setRequest({ account, status: "loading" });
    try {
      const reader = await cUsdcReader(account);
      const amount = await loadConfidentialBalance(account, cUsdc, reader);
      setRequest({ account, status: "decrypted", amount });
    } catch (cause) {
      setRequest({
        account,
        status: "error",
        message: cause instanceof Error ? cause.message : "The balance could not be decrypted.",
      });
    }
  }, [account]);

  return { state: view(account, request), reveal };
}

function view(account: Address | null, request: Request | null): BalanceState {
  if (!account) return { status: "locked" };
  const cached = cachedBalance(account, cUsdc);
  if (cached !== undefined) return { status: "decrypted", amount: cached };
  if (!request || request.account !== account) return { status: "locked" };
  if (request.status === "loading") return { status: "loading" };
  if (request.status === "error") return { status: "error", message: request.message };
  return { status: "decrypted", amount: request.amount };
}

async function cUsdcReader(account: Address): Promise<BalanceReader> {
  const sdk = await getSigningSdk(account);
  const token = sdk.createWrappedToken(cUsdc);
  return {
    grantPermit: (contracts) => sdk.permits.grantPermit(contracts),
    balanceOf: (owner) => token.balanceOf(owner),
  };
}
