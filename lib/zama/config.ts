import { createPublicClient, createWalletClient, custom, http, type EIP1193Provider } from "viem";
import { sepolia as sepoliaChain } from "viem/chains";
import { memoryStorage, ZamaSDK, type GenericStorage } from "@zama-fhe/sdk";
import { sepolia } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";

let pending: Promise<ZamaSDK> | undefined;

// `window` is read inside this function, not at import time, so the server can load the module.
export function getSdk(): Promise<ZamaSDK> {
  if (!pending) {
    pending = createSdk().catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}

async function createSdk(): Promise<ZamaSDK> {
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
  });

  const config = createConfig({
    chains: [sepolia],
    publicClient,
    walletClient,
    relayers: { [sepolia.id]: await relayerFor(inBrowser) },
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

// `web()` pulls in the browser worker. Node, including this repo's check script, uses `node()`.
async function relayerFor(inBrowser: boolean) {
  if (inBrowser) {
    const { web } = await import("@zama-fhe/sdk/web");
    return web();
  }
  const { node } = await import("@zama-fhe/sdk/node");
  return node();
}

// IndexedDB keeps the browser key pair. Node has no IndexedDB, so a script uses memory.
async function storageFor(inBrowser: boolean): Promise<GenericStorage> {
  if (!inBrowser) return memoryStorage;
  const { indexedDBStorage } = await import("@zama-fhe/sdk");
  return indexedDBStorage;
}
