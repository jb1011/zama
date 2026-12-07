import { createVaultClient, type Batch, type BatchRef } from "@zama-fhe/sdk/vaults";
import { createPublicClient, http, parseAbiItem, type Address, type Hex } from "viem";
import { sepolia } from "viem/chains";
import { sepolia as zamaSepolia } from "@zama-fhe/sdk/chains";
import { getSdk, getSigningSdk } from "../zama/config";
import { holdsDeposit } from "../demo/track-view";
import { catalog } from "./catalog";
import { sendAtomicCalls } from "./deposit";

const joinedEvent = parseAbiItem("event Joined(uint256 indexed batchId, address indexed account, bytes32 amount)");
const claimedEvent = parseAbiItem("event Claimed(uint256 indexed batchId, address indexed account, bytes32 amount)");

export type UserDeposit = {
  vaultId: string;
  direction: "deposit" | "redeem";
  txHash: Hex;
  ref: BatchRef;
};

export function positionKey(deposit: UserDeposit): string {
  return `${deposit.vaultId}:${deposit.direction}:${deposit.ref.batchId.toString()}`;
}

export async function findDeposits(account: Address): Promise<UserDeposit[]> {
  const client = publicClient();
  const head = await client.getBlockNumber();
  // The log endpoint drops older history. A fresh withdraw still has to be inside this window.
  const span = BigInt(10000);
  const fromBlock = head > span ? head - span : BigInt(0);
  const found = await Promise.all(
    catalog.flatMap((vault) =>
      (["deposit", "redeem"] as const).map(async (direction) => {
        const batcher = batcherAddress(vault, direction);
        const logs = await logsUntilHead(client, {
          address: batcher,
          event: joinedEvent,
          args: { account },
          fromBlock,
          head,
        });
        return logs.flatMap((log) => {
          const batchId = log.args.batchId;
          const txHash = log.transactionHash;
          if (batchId === undefined || txHash === null || log.blockNumber === null) return [];
          const ref: BatchRef = { chainId: vault.chainId, batcher, batchId };
          return [{ vaultId: vault.id, direction, txHash, blockNumber: log.blockNumber, logIndex: log.logIndex ?? 0, ref }];
        });
      }),
    ),
  );
  const logs = found.flat();
  logs.sort((a, b) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1));
  const byBatch = new Map<string, UserDeposit>();
  for (const log of logs) {
    byBatch.set(positionKey(log), { vaultId: log.vaultId, direction: log.direction, txHash: log.txHash, ref: log.ref });
  }
  return [...byBatch.values()];
}

export async function readOpenPositions(account: Address): Promise<{ deposit: UserDeposit; batch: Batch; claimTx: Hex | null }[]> {
  const [deposits, claims] = await Promise.all([findDeposits(account), findUserClaims(account)]);
  const rows = await Promise.all(deposits.map(async (deposit) => ({ deposit, batch: await readUserBatch(account, deposit.ref) })));
  return rows
    .filter((row) => holdsDeposit(row.batch.deposit))
    .map((row) => ({ ...row, claimTx: claims.get(positionKey(row.deposit)) ?? null }));
}

// A claim from this wallet means the deposit was taken. The slot keeps a new ciphertext, so the zero handle check still looks open.
export async function findUserClaims(account: Address): Promise<Map<string, Hex>> {
  const client = publicClient();
  const head = await client.getBlockNumber();
  const span = BigInt(10000);
  const fromBlock = head > span ? head - span : BigInt(0);
  const found = await Promise.all(
    catalog.flatMap((vault) =>
      (["deposit", "redeem"] as const).map(async (direction) => {
        const batcher = batcherAddress(vault, direction);
        const logs = await logsUntilHead(client, {
          address: batcher,
          event: claimedEvent,
          args: { account },
          fromBlock,
          head,
        });
        return logs.flatMap((log) => {
          const batchId = log.args.batchId;
          const txHash = log.transactionHash;
          if (batchId === undefined || txHash === null || log.blockNumber === null) return [];
          const ref: BatchRef = { chainId: vault.chainId, batcher, batchId };
          return [{ vaultId: vault.id, direction, txHash, blockNumber: log.blockNumber, ref }];
        });
      }),
    ),
  );
  const logs = found.flat();
  logs.sort((a, b) => (a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : 0));
  const senders = await Promise.all(logs.map((log) => client.getTransaction({ hash: log.txHash })));
  const claims = new Map<string, Hex>();
  logs.forEach((log, index) => {
    const sender = senders[index];
    if (!sender || sender.from.toLowerCase() !== account.toLowerCase()) return;
    claims.set(positionKey(log), log.txHash);
  });
  return claims;
}

export async function readUserBatch(account: Address, ref: BatchRef): Promise<Batch> {
  const sdk = await getSdk();
  return createVaultClient(sdk).readBatch(ref, account);
}

export async function claimTracked(account: Address, ref: BatchRef): Promise<Hex> {
  const sdk = await getSigningSdk(account);
  const result = await createVaultClient(sdk).claim(ref, account);
  return result.txHash;
}

export async function quitTracked(account: Address, ref: BatchRef): Promise<Hex> {
  const sdk = await getSigningSdk(account);
  const result = await createVaultClient(sdk).quit(ref);
  return result.txHash;
}

export async function claimTrackedAll(account: Address, refs: BatchRef[]): Promise<Hex> {
  const only = refs[0];
  if (refs.length === 1 && only) return claimTracked(account, only);
  const sdk = await getSigningSdk(account);
  const vaults = createVaultClient(sdk);
  const calls = refs.map((ref) => {
    const call = vaults.prepareClaim(ref, account);
    return { to: call.to, data: call.data, value: call.value };
  });
  return sendAtomicCalls(
    account,
    calls,
    "This wallet cannot claim these vaults together. Claiming one would show which vault you picked.",
  );
}

export async function quitTrackedAll(account: Address, refs: BatchRef[]): Promise<Hex> {
  const only = refs[0];
  if (refs.length === 1 && only) return quitTracked(account, only);
  const sdk = await getSigningSdk(account);
  const vaults = createVaultClient(sdk);
  const calls = refs.map((ref) => {
    const call = vaults.prepareQuit(ref);
    return { to: call.to, data: call.data, value: call.value };
  });
  return sendAtomicCalls(
    account,
    calls,
    "This wallet cannot quit these vaults together. Quitting one would show which vault you picked.",
  );
}

function batcherAddress(vault: (typeof catalog)[number], direction: "deposit" | "redeem"): Address {
  const batcher = vault.batchers[direction];
  // The catalog stores one address. The SDK type also allows a batcher history.
  if (typeof batcher !== "string") throw new Error("Each catalog vault has one deposit batcher and one redeem batcher.");
  return batcher;
}

function publicClient() {
  return createPublicClient({ chain: sepolia, transport: http(zamaSepolia.network) });
}

async function logsUntilHead(
  client: ReturnType<typeof publicClient>,
  query: { address: Address; event: typeof claimedEvent | typeof joinedEvent; args: { account: Address }; fromBlock: bigint; head: bigint },
) {
  const { head, ...args } = query;
  try {
    return await client.getLogs({ ...args, toBlock: head });
  } catch {
    const cushion = BigInt(5);
    const toBlock = head > cushion ? head - cushion : head;
    return await client.getLogs({ ...args, toBlock });
  }
}
