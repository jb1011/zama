import { createVaultClient, type Batch, type BatchRef } from "@zama-fhe/sdk/vaults";
import { createPublicClient, http, parseAbiItem, type Address, type Hex } from "viem";
import { sepolia } from "viem/chains";
import { sepolia as zamaSepolia } from "@zama-fhe/sdk/chains";
import { getSdk, getSigningSdk } from "../zama/config";
import { holdsDeposit } from "../demo/track-view";
import { catalog } from "./catalog";

const joinedEvent = parseAbiItem("event Joined(uint256 indexed batchId, address indexed account, bytes32 amount)");
const claimedEvent = parseAbiItem("event Claimed(uint256 indexed batchId, address indexed account, bytes32 amount)");

export type UserDeposit = {
  vaultId: string;
  txHash: Hex;
  ref: BatchRef;
};

export async function findDeposits(account: Address): Promise<UserDeposit[]> {
  const client = publicClient();
  const head = await client.getBlockNumber();
  // The log endpoint can lag the block number by a few blocks, and it drops older history.
  const cushion = BigInt(5);
  const span = BigInt(10000);
  const toBlock = head > cushion ? head - cushion : head;
  const fromBlock = toBlock > span ? toBlock - span : BigInt(0);
  const found = await Promise.all(
    catalog.map(async (vault) => {
      const batcher = depositAddress(vault);
      const logs = await client.getLogs({
        address: batcher,
        event: joinedEvent,
        args: { account },
        fromBlock,
        toBlock,
      });
      return logs.flatMap((log) => {
        const batchId = log.args.batchId;
        const txHash = log.transactionHash;
        if (batchId === undefined || txHash === null || log.blockNumber === null) return [];
        const ref: BatchRef = { chainId: vault.chainId, batcher, batchId };
        return [{ vaultId: vault.id, txHash, blockNumber: log.blockNumber, logIndex: log.logIndex ?? 0, ref }];
      });
    }),
  );
  const logs = found.flat();
  logs.sort((a, b) => (a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1));
  const byBatch = new Map<string, UserDeposit>();
  for (const log of logs) byBatch.set(`${log.vaultId}:${log.ref.batchId}`, { vaultId: log.vaultId, txHash: log.txHash, ref: log.ref });
  return [...byBatch.values()];
}

export async function readOpenPositions(account: Address): Promise<{ deposit: UserDeposit; batch: Batch; claimTx: Hex | null }[]> {
  const [deposits, claims] = await Promise.all([findDeposits(account), findUserClaims(account)]);
  const rows = await Promise.all(deposits.map(async (deposit) => ({ deposit, batch: await readUserBatch(account, deposit.ref) })));
  return rows
    .filter((row) => holdsDeposit(row.batch.deposit))
    .map((row) => ({ ...row, claimTx: claims.get(`${row.deposit.vaultId}:${row.deposit.ref.batchId}`) ?? null }));
}

// A claim from this wallet means the deposit was taken. The slot keeps a new ciphertext, so the zero handle check still looks open.
export async function findUserClaims(account: Address): Promise<Map<string, Hex>> {
  const client = publicClient();
  const head = await client.getBlockNumber();
  const span = BigInt(10000);
  const fromBlock = head > span ? head - span : BigInt(0);
  const found = await Promise.all(
    catalog.map(async (vault) => {
      const batcher = depositAddress(vault);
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
        return [{ vaultId: vault.id, batchId, txHash, blockNumber: log.blockNumber }];
      });
    }),
  );
  const logs = found.flat();
  logs.sort((a, b) => (a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : 0));
  const senders = await Promise.all(logs.map((log) => client.getTransaction({ hash: log.txHash })));
  const claims = new Map<string, Hex>();
  logs.forEach((log, index) => {
    const sender = senders[index];
    if (!sender || sender.from.toLowerCase() !== account.toLowerCase()) return;
    claims.set(`${log.vaultId}:${log.batchId}`, log.txHash);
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

function depositAddress(vault: (typeof catalog)[number]): Address {
  const batcher = vault.batchers.deposit;
  // The catalog stores one address. The SDK type also allows a batcher history.
  if (typeof batcher !== "string") throw new Error("Each catalog vault has one deposit batcher.");
  return batcher;
}

function publicClient() {
  return createPublicClient({ chain: sepolia, transport: http(zamaSepolia.network) });
}

async function logsUntilHead(
  client: ReturnType<typeof publicClient>,
  query: { address: Address; event: typeof claimedEvent; args: { account: Address }; fromBlock: bigint; head: bigint },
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
