import { VaultBatcherPausedError } from "@zama-fhe/sdk";
import { createVaultClient, type BatchState, type OpenBatch, type VaultClient } from "@zama-fhe/sdk/vaults";
import { getCallsStatus, sendCalls } from "viem/actions";
import { createPublicClient, createWalletClient, custom, decodeEventLog, formatUnits, getAddress, http, isAddress, parseAbi, parseAbiItem, type Address, type EIP1193Provider, type Hex, type PublicClient } from "viem";
import { sepolia } from "viem/chains";
import { sepolia as zamaSepolia } from "@zama-fhe/sdk/chains";
import { getSdk, getSigningSdk } from "../zama/config";
import { catalog, cUsdc, depositGroup, strategies, usdc, type CatalogVault } from "./catalog";
import { rememberPickedVault } from "./picked";

const joinedEvent = parseAbiItem("event Joined(uint256 indexed batchId, address indexed account, bytes32 amount)");

const mintAbi = parseAbi(["function mint(address to, uint256 amount)"]);
const strategyAbi = parseAbi([
  "function name() view returns (string)",
  "function totalAssets() view returns (uint256)",
]);

export type VaultRead = {
  id: string;
  batchId: string | null;
  state: BatchState | null;
  paused: boolean;
  error: string | null;
  name: string | null;
  totalAssets: string | null;
};

export async function connectWallet(): Promise<Address> {
  const provider = browserProvider();
  const wallet = createWalletClient({ chain: sepolia, transport: custom(provider) });
  const accounts = await wallet.requestAddresses();
  const account = accounts[0];
  if (!account) throw new Error("The wallet returned no account.");
  await ensureSepolia(account);
  return account;
}

// eth_accounts returns an account this site was already allowed to use. It does not open a prompt.
export async function connectedAccount(): Promise<Address | null> {
  if (typeof window === "undefined") return null;
  const browser = window as Window & { ethereum?: unknown };
  if (!isEthereumProvider(browser.ethereum)) return null;
  return firstAccount(await browser.ethereum.request({ method: "eth_accounts" }));
}

export function watchAccounts(onChange: (account: Address | null) => void): () => void {
  if (typeof window === "undefined") return () => {};
  let detach = () => {};
  const attach = () => {
    detach();
    const browser = window as Window & { ethereum?: unknown };
    if (!isEthereumProvider(browser.ethereum) || !isEventProvider(browser.ethereum)) return;
    const provider = browser.ethereum;
    const handle = (accounts: string[]) => onChange(firstAccount(accounts));
    provider.on("accountsChanged", handle);
    detach = () => provider.removeListener("accountsChanged", handle);
  };
  attach();
  window.addEventListener("ethereum#initialized", attach);
  return () => {
    detach();
    window.removeEventListener("ethereum#initialized", attach);
  };
}

export async function readVaults(): Promise<VaultRead[]> {
  const sdk = await getSdk();
  const vaults = createVaultClient(sdk);
  const client = publicClient();
  return Promise.all(
    catalog.map(async (vault) => {
      const strategy = await readStrategy(client, vault.id);
      try {
        const open = await vaults.readOpenBatches(vault, "deposit");
        const batch = open.find((item) => item.vaultId === vault.id) ?? null;
        // A missing open batch means every batcher is closed. The card cannot be chosen.
        if (!batch) return { id: vault.id, batchId: null, state: null, paused: true, error: null, ...strategy };
        return {
          id: vault.id,
          batchId: batch.batchId.toString(),
          // The open batch is the one a deposit still reaches. readBatch reports its state.
          state: await batchState(vaults, batch),
          paused: batch.paused,
          error: null,
          ...strategy,
        };
      } catch (error) {
        if (error instanceof VaultBatcherPausedError) {
          return { id: vault.id, batchId: null, state: null, paused: true, error: null, ...strategy };
        }
        return { id: vault.id, batchId: null, state: null, paused: true, error: errorText(error), ...strategy };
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
  const chosen = depositGroup.vaults.find((item) => item.id === vault.id);
  if (!chosen) throw new Error("That vault is outside the set of four.");
  const sdk = await getSigningSdk(account);
  const prepared = await createVaultClient(sdk).prepareDeposit(
    depositGroup,
    { account, vaultId: chosen.id, amount },
    { route: "direct" },
  );
  const wallet = createWalletClient({ account, chain: sepolia, transport: custom(browserProvider()) });
  let id: string;
  try {
    const sent = await sendCalls(wallet, {
      account,
      forceAtomic: true,
      calls: prepared.calls.map((call) => ({ to: call.to, data: call.data, value: call.value })),
    });
    id = sent.id;
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AtomicityNotSupportedError") {
      throw new Error("This wallet cannot send the four vault calls together. Sending them separately would show which vault you picked.");
    }
    throw cause;
  }
  const status = await waitForBundle(wallet, id);
  const batcher = batcherAddress(vault);
  const found = chosenJoin(status.receipts ?? [], batcher, account);
  if (!found) throw new Error("The deposit was sent, but the receipt has no batch for the vault you picked.");
  rememberPickedVault(account, found.hash, chosen.id);
  return found;
}

export async function sendAtomicCalls(
  account: Address,
  calls: { to: Address; data: Hex; value: bigint }[],
  unsupported: string,
): Promise<Hex> {
  const wallet = createWalletClient({ account, chain: sepolia, transport: custom(browserProvider()) });
  let id: string;
  try {
    const sent = await sendCalls(wallet, { account, forceAtomic: true, calls });
    id = sent.id;
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AtomicityNotSupportedError") throw new Error(unsupported);
    throw cause;
  }
  const status = await waitForBundle(wallet, id);
  const hash = status.receipts?.find((receipt) => receipt.transactionHash)?.transactionHash;
  if (!hash) throw new Error("The vault calls were sent, but no transaction hash came back.");
  return hash;
}

// Redeem spends shares. The output stays in the redeem batch until that batch settles and the user claims it.
export async function redeemShares(account: Address, vault: CatalogVault, amount: bigint): Promise<{ hash: Hex; batchId: string }> {
  const sdk = await getSigningSdk(account);
  const outcome = await createVaultClient(sdk).redeem(vault, { amount });
  const hash = outcome.txHashes[outcome.txHashes.length - 1];
  const batch = outcome.batches[0];
  if (!hash || !batch) throw new Error("The withdraw returned no transaction.");
  return { hash, batchId: batch.batchId.toString() };
}

async function batchState(vaults: VaultClient, batch: OpenBatch): Promise<BatchState | null> {
  try {
    const detail = await vaults.readBatch(batch);
    return detail.state;
  } catch {
    return null;
  }
}

async function waitForBundle(client: ReturnType<typeof createWalletClient>, id: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const status = await getCallsStatus(client, { id });
    if (status.status === "success") return status;
    if (status.status === "failure") throw new Error("The deposit bundle failed.");
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("The deposit bundle is still pending.");
}

function chosenJoin(
  receipts: { logs: { address: Hex; data: Hex; topics: Hex[] }[]; transactionHash: Hex }[],
  batcher: Address,
  account: Address,
): { hash: Hex; batchId: string } | null {
  for (const receipt of receipts) {
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== batcher.toLowerCase()) continue;
      if (log.topics.length < 1) continue;
      try {
        const decoded = decodeEventLog({
          abi: [joinedEvent],
          data: log.data,
          topics: log.topics as [Hex, ...Hex[]],
        });
        if (decoded.eventName !== "Joined") continue;
        if (decoded.args.account.toLowerCase() !== account.toLowerCase()) continue;
        return { hash: receipt.transactionHash, batchId: decoded.args.batchId.toString() };
      } catch {
        continue;
      }
    }
  }
  return null;
}

function batcherAddress(vault: CatalogVault): Address {
  const batcher = vault.batchers.deposit;
  if (typeof batcher !== "string") throw new Error("Each catalog vault has one deposit batcher.");
  return batcher;
}

function publicClient() {
  return createPublicClient({ chain: sepolia, transport: http(zamaSepolia.network) });
}

async function readStrategy(
  client: PublicClient,
  id: CatalogVault["id"],
): Promise<{ name: string | null; totalAssets: string | null }> {
  const address = strategies[id];
  try {
    const [name, assets] = await Promise.all([
      client.readContract({ address, abi: strategyAbi, functionName: "name" }),
      client.readContract({ address, abi: strategyAbi, functionName: "totalAssets" }),
    ]);
    return { name, totalAssets: formatAssets(assets) };
  } catch {
    return { name: null, totalAssets: null };
  }
}

function formatAssets(amount: bigint): string {
  const [whole, frac = ""] = formatUnits(amount, 6).split(".");
  const cents = `${frac}00`.slice(0, 2);
  return `${BigInt(whole ?? "0").toLocaleString("en-US")}.${cents}`;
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

type AccountEvents = EIP1193Provider & {
  on: (event: "accountsChanged", listener: (accounts: string[]) => void) => void;
  removeListener: (event: "accountsChanged", listener: (accounts: string[]) => void) => void;
};

function isEventProvider(value: EIP1193Provider): value is AccountEvents {
  return "on" in value && typeof value.on === "function" && "removeListener" in value && typeof value.removeListener === "function";
}

function firstAccount(value: unknown): Address | null {
  const account = Array.isArray(value) ? value[0] : undefined;
  return typeof account === "string" && isAddress(account) ? getAddress(account) : null;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "The vault could not be read.";
}
