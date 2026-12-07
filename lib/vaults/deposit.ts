import { VaultBatcherPausedError } from "@zama-fhe/sdk";
import { createVaultClient, type OpenBatch } from "@zama-fhe/sdk/vaults";
import { createPublicClient, createWalletClient, custom, http, parseAbi, type Address, type EIP1193Provider, type Hex } from "viem";
import { sepolia } from "viem/chains";
import { sepolia as zamaSepolia } from "@zama-fhe/sdk/chains";
import { getSdk, getSigningSdk } from "../zama/config";
import { catalog, cUsdc, usdc, type CatalogVault } from "./catalog";

const mintAbi = parseAbi(["function mint(address to, uint256 amount)"]);

export type VaultRead = { id: string; open: OpenBatch | null; error: string | null };

export async function connectWallet(): Promise<Address> {
  const provider = browserProvider();
  const wallet = createWalletClient({ chain: sepolia, transport: custom(provider) });
  const accounts = await wallet.requestAddresses();
  const account = accounts[0];
  if (!account) throw new Error("The wallet returned no account.");
  await ensureSepolia(account);
  return account;
}

export async function readVaults(): Promise<VaultRead[]> {
  const sdk = await getSdk();
  const vaults = createVaultClient(sdk);
  return Promise.all(
    catalog.map(async (vault) => {
      try {
        const open = await vaults.readOpenBatches(vault, "deposit");
        return { id: vault.id, open: open.find((batch) => batch.vaultId === vault.id) ?? null, error: null };
      } catch (error) {
        if (error instanceof VaultBatcherPausedError) {
          return { id: vault.id, open: null, error: null };
        }
        return { id: vault.id, open: null, error: errorText(error) };
      }
    }),
  );
}

export async function mintUsdc(account: Address, amount: bigint): Promise<Hex> {
  await ensureSepolia(account);
  const hash = await createWalletClient({
    account,
    chain: sepolia,
    transport: custom(browserProvider()),
  }).writeContract({
    address: usdc,
    abi: mintAbi,
    functionName: "mint",
    args: [account, amount],
  });
  await publicClient().waitForTransactionReceipt({ hash });
  return hash;
}

export async function shieldUsdc(account: Address, amount: bigint): Promise<Hex> {
  const sdk = await getSigningSdk(account);
  const wrapped = sdk.createWrappedToken(cUsdc);
  const result = await wrapped.shield(amount);
  return result.txHash;
}

export async function depositUsdc(account: Address, vault: CatalogVault, amount: bigint): Promise<{ hash: Hex; batchId: string }> {
  const sdk = await getSigningSdk(account);
  const outcome = await createVaultClient(sdk).deposit(vault, { amount });
  const hash = outcome.txHashes[0];
  const batch = outcome.batches[0];
  if (!hash || !batch) throw new Error("The deposit returned no transaction.");
  return { hash, batchId: batch.batchId.toString() };
}

function publicClient() {
  return createPublicClient({ chain: sepolia, transport: http(zamaSepolia.network) });
}

async function ensureSepolia(account: Address): Promise<void> {
  await createWalletClient({
    account,
    chain: sepolia,
    transport: custom(browserProvider()),
  }).switchChain({ id: sepolia.id });
}

function browserProvider(): EIP1193Provider {
  if (typeof window === "undefined") throw new Error("The wallet is only available in the browser.");
  const browser = window as Window & { ethereum?: unknown };
  if (!isEthereumProvider(browser.ethereum)) throw new Error("No wallet was found in this browser.");
  return browser.ethereum;
}

function isEthereumProvider(value: unknown): value is EIP1193Provider {
  return typeof value === "object" && value !== null && "request" in value && typeof value.request === "function";
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "The vault could not be read.";
}
