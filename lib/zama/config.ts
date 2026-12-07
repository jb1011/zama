import { createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider } from "viem";
import { sepolia as sepoliaChain } from "viem/chains";
import { memoryStorage, ZamaSDK, type GenericStorage, type RelayerConfig } from "@zama-fhe/sdk";
import { sepolia } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";

let pending: Promise<ZamaSDK> | undefined;
let signingPending: Promise<ZamaSDK> | undefined;
let signingAccount: Address | undefined;

// `window` is read inside this function, not at import time, so the server can load the module.
// A Node caller passes `node()` from `@zama-fhe/sdk/node`. This file does not import that entry, because the browser bundle cannot load it.
export function getSdk(nodeRelayer?: RelayerConfig): Promise<ZamaSDK> {
  if (!pending) {
    pending = createSdk(nodeRelayer).catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}

// Reads can use a wallet client with no account. Writes cannot: viem only signs when the account was set on that client.
export function getSigningSdk(account: Address): Promise<ZamaSDK> {
  if (signingPending && signingAccount === account) return signingPending;
  signingAccount = account;
  const next = createSdk(undefined, account).catch((error: unknown) => {
    if (signingPending === next) {
      signingPending = undefined;
      signingAccount = undefined;
    }
    throw error;
  });
  signingPending = next;
  return next;
}

async function createSdk(nodeRelayer?: RelayerConfig, account?: Address): Promise<ZamaSDK> {
  const inBrowser = typeof window !== "undefined";
  const ethereum = inBrowser ? readEthereum() : undefined;
  const rpc = http(sepolia.network);

  const publicClient = createPublicClient({
    chain: sepoliaChain,
    transport: rpc,
  });
  const walletClient = createWalletClient({
    chain: sepoliaChain,
    transport: ethereum ? custom(ethereum) : rpc,
    ...(account ? { account } : {}),
  });

  const config = createConfig({
    chains: [sepolia],
    publicClient,
    walletClient,
    relayers: { [sepolia.id]: await relayerFor(inBrowser, nodeRelayer) },
    storage: await storageFor(inBrowser),
    ...(ethereum ? { ethereum } : {}),
  });

  return new ZamaSDK(config);
}

// The DOM types do not declare an injected wallet, so the lookup is widened before the guard.
function readEthereum(): EIP1193Provider | undefined {
  const browser = window as Window & { ethereum?: unknown };
  return isEthereumProvider(browser.ethereum) ? browser.ethereum : undefined;
}

function isEthereumProvider(value: unknown): value is EIP1193Provider {
  return (
    typeof value === "object" &&
    value !== null &&
    "request" in value &&
    typeof value.request === "function"
  );
}

// `web()` pulls in the browser worker. Next does not reliably bundle that worker, so encryption stays on the page thread.
async function relayerFor(inBrowser: boolean, nodeRelayer?: RelayerConfig): Promise<RelayerConfig> {
  if (inBrowser) {
    const { web } = await import("@zama-fhe/sdk/web");
    return web({ offloadEncrypt: false });
  }
  if (!nodeRelayer) throw new Error("A Node caller must pass the Node relayer into getSdk.");
  return nodeRelayer;
}

// IndexedDB keeps the browser key pair. Node has no IndexedDB, so a script uses memory.
async function storageFor(inBrowser: boolean): Promise<GenericStorage> {
  if (!inBrowser) return memoryStorage;
  const { indexedDBStorage } = await import("@zama-fhe/sdk");
  return indexedDBStorage;
}
