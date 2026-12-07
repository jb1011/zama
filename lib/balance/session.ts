import type { Address } from "viem";

export type BalanceReader = {
  grantPermit: (contracts: Address[]) => Promise<void>;
  balanceOf: (owner: Address) => Promise<bigint>;
};

// One permit and one decrypted amount per account for this browser session.
// A later render reads the amount from here and does not sign again.
const permits = new Set<string>();
const amounts = new Map<string, bigint>();
const inflight = new Map<string, Promise<bigint>>();

function cacheKey(account: Address, token: Address): string {
  return `${account}:${token}`;
}

export function cachedBalance(account: Address, token: Address): bigint | undefined {
  return amounts.get(cacheKey(account, token));
}

export function clearConfidentialBalanceSession(): void {
  permits.clear();
  amounts.clear();
  inflight.clear();
}

export async function loadConfidentialBalance(
  account: Address,
  token: Address,
  reader: BalanceReader,
): Promise<bigint> {
  const key = cacheKey(account, token);
  const cached = amounts.get(key);
  if (cached !== undefined) return cached;
  const pending = inflight.get(key);
  if (pending) return pending;
  const next = decrypt(key, account, token, reader);
  inflight.set(key, next);
  try {
    return await next;
  } finally {
    if (inflight.get(key) === next) inflight.delete(key);
  }
}

async function decrypt(key: string, account: Address, token: Address, reader: BalanceReader): Promise<bigint> {
  if (!permits.has(key)) {
    await reader.grantPermit([token]);
    permits.add(key);
  }
  const amount = await reader.balanceOf(account);
  amounts.set(key, amount);
  return amount;
}
