const STORAGE_KEY = "tidewater.pickedVault";

type SavedPick = { account: string; txHash: string; vaultId: string };

export function rememberPickedVault(account: string, txHash: string, vaultId: string): void {
  if (typeof window === "undefined") return;
  const next = read().filter((item) => item.account !== account.toLowerCase() || item.txHash !== txHash.toLowerCase());
  next.push({ account: account.toLowerCase(), txHash: txHash.toLowerCase(), vaultId });
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function readPickedVaults(account: string): Record<string, string> {
  const picks: Record<string, string> = {};
  for (const item of read()) {
    if (item.account === account.toLowerCase()) picks[item.txHash] = item.vaultId;
  }
  return picks;
}

function read(): SavedPick[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSaved);
  } catch {
    return [];
  }
}

function isSaved(value: unknown): value is SavedPick {
  if (typeof value !== "object" || value === null) return false;
  const pick = value as SavedPick;
  return typeof pick.account === "string" && typeof pick.txHash === "string" && typeof pick.vaultId === "string";
}
