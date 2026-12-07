import { createPublicClient, getAddress, http, parseAbi, type Address } from "viem";
import { sepolia } from "viem/chains";
import { sepolia as zamaSepolia } from "@zama-fhe/sdk/chains";
import { catalog } from "./catalog";

export type ShareMeta = {
  token: Address;
  decimals: number;
  symbol: string;
};

// Claim pays the batcher's share token. That confidential balance is the position in the vault.
const shares = new Map<string, ShareMeta>();

export function cachedShare(vaultId: string): ShareMeta | undefined {
  return shares.get(vaultId);
}

export function rememberShare(vaultId: string, meta: ShareMeta): void {
  shares.set(vaultId, meta);
}

export function clearShareSession(): void {
  shares.clear();
}

export async function readShareToken(vaultId: string): Promise<Address> {
  const vault = catalog.find((item) => item.id === vaultId);
  if (!vault) throw new Error("That vault is not in the catalog.");
  const batcher = vault.batchers.deposit;
  if (typeof batcher !== "string") throw new Error("Each catalog vault has one deposit batcher.");
  const client = createPublicClient({ chain: sepolia, transport: http(zamaSepolia.network) });
  const token = await client.readContract({
    address: batcher,
    abi: parseAbi(["function toToken() view returns (address)"]),
    functionName: "toToken",
  });
  return getAddress(token);
}
