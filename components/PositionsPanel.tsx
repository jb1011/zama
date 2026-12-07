"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { parseUnits, type Address, type Hex } from "viem";
import { positionKey, useBatchTracker, type OpenPosition } from "../hooks/useBatchTracker";
import { usePosition, type PositionState } from "../hooks/usePosition";
import { formatPosition, positionNote } from "../lib/demo/position-view";
import { cardView, picksNeeded, positionGroup, shownDeposits } from "../lib/demo/track-view";
import { catalog, depositGroup } from "../lib/vaults/catalog";
import { readPickedVaults, rememberPickedVault } from "../lib/vaults/picked";
import { AccountMenu } from "./AccountMenu";
import { connectedAccount, connectWallet, mintUsdc, redeemShares, shieldUsdc, watchAccounts } from "../lib/vaults/deposit";

export function PositionsPanel() {
  const [account, setAccount] = useState<Address | null>(null);
  const [menuBusy, setMenuBusy] = useState<"connect" | "mint" | "shield" | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [mintHash, setMintHash] = useState<Hex | null>(null);
  const [shieldHash, setShieldHash] = useState<Hex | null>(null);
  const track = useBatchTracker(account);
  const [tab, setTab] = useState<"current" | "old">("current");
  const [, setPickTick] = useState(0);
  const storedPicks = account ? readPickedVaults(account) : null;
  const [groups, setGroups] = useState<Record<string, "current" | "old" | "wait">>({});
  const onGroup = useCallback((key: string, group: "current" | "old" | "wait") => {
    setGroups((prev) => (prev[key] === group ? prev : { ...prev, [key]: group }));
  }, []);

  function runMenu(kind: "connect" | "mint" | "shield", action: () => Promise<void>) {
    void runMenuAction(kind, action, setMenuBusy, setMenuError);
  }

  useEffect(() => {
    let cancelled = false;
    const apply = (next: Address | null) => {
      if (!cancelled) setAccount(next);
    };
    const read = () => {
      connectedAccount().then(apply).catch(() => apply(null));
    };
    read();
    const stop = watchAccounts(apply);
    window.addEventListener("ethereum#initialized", read);
    return () => {
      cancelled = true;
      stop();
      window.removeEventListener("ethereum#initialized", read);
    };
  }, []);

  const ready = track.status.kind === "ready" ? track.status.positions : null;
  const visible = ready ? visiblePositions(ready, storedPicks) : [];
  const asking =
    ready !== null &&
    storedPicks !== null &&
    picksNeeded(ready.map((position) => position.deposit), (txHash) => storedPicks[txHash.toLowerCase()] ?? null).length > 0;

  return (
    <section className="panel">
      <header className="top">
        <div>
          <p className="mark">Sepolia</p>
          <h1>
            <Link href="/">My privet yield</Link>
          </h1>
        </div>
        <div className="header-actions">
          <Link className="ghost" href="/">
            Home
          </Link>
          <AccountMenu
            account={account}
            busy={menuBusy}
            onConnect={() => runMenu("connect", async () => setAccount(await connectWallet()))}
            onMint={() => runMenu("mint", async () => setMintHash(await mintUsdc(requireAccount(account), parseUnits("1.00", 6))))}
            onShield={() => runMenu("shield", async () => setShieldHash(await shieldUsdc(requireAccount(account), parseUnits("1.00", 6))))}
          />
        </div>
      </header>
      <p className="lead">Your positions.</p>
      {menuError ? <p className="error">{menuError}</p> : null}
      {mintHash ? <TxLine label="Mint" hash={mintHash} /> : null}
      {shieldHash ? <TxLine label="Shield" hash={shieldHash} /> : null}
      {!account ? <p className="plain">Connect a wallet to see your positions.</p> : null}
      {account && (track.status.kind === "idle" || track.status.kind === "loading") ? <p className="plain">Reading your positions.</p> : null}
      {track.status.kind === "empty" ? <p className="plain">You have no open position in these vaults.</p> : null}
      {track.status.kind === "error" ? <p className="error">{track.status.message}</p> : null}
      {track.claimHash ? <TxLine label="Claim" hash={track.claimHash} /> : null}
      {track.quitHash ? <TxLine label="Quit" hash={track.quitHash} /> : null}
      {track.actionError ? <p className="error">{track.actionError}</p> : null}
      {ready && account ? (
        <PositionChoice positions={ready} picks={storedPicks} account={account} onPicked={() => setPickTick((value) => value + 1)} />
      ) : null}
      {ready && account ? (
        <PositionTabs tab={tab} groups={groups} positions={visible} onTab={setTab} suppressEmpty={storedPicks === null || asking} />
      ) : null}
      {ready && account ? (
        <div className="pick-grid">
          {visible.map((position) => (
            <PositionCard
              key={positionKey(position.deposit)}
              tab={tab}
              account={account}
              position={position}
              claimTx={position.claimTx ?? track.localClaims[positionKey(position.deposit)] ?? null}
              now={track.now}
              busy={track.busyId === positionKey(position.deposit)}
              onClaim={() => void track.claim(position)}
              onQuit={() => void track.quit(position)}
              onWithdrawn={() => track.reload()}
              onGroup={onGroup}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function visiblePositions(positions: OpenPosition[], picks: Record<string, string> | null): OpenPosition[] {
  const deposits = positions.map((position) => position.deposit);
  if (picks === null) {
    const hidden = new Set(picksNeeded(deposits, () => null).map((group) => group.txHash.toLowerCase()));
    return positions.filter((position) => !hidden.has(position.deposit.txHash.toLowerCase()));
  }
  const shown = new Set(shownDeposits(deposits, (txHash) => picks[txHash.toLowerCase()] ?? null));
  return positions.filter((position) => shown.has(position.deposit));
}

function PositionChoice({
  positions,
  picks,
  account,
  onPicked,
}: {
  positions: OpenPosition[];
  picks: Record<string, string> | null;
  account: Address;
  onPicked: () => void;
}) {
  if (picks === null) return null;
  const needing = picksNeeded(positions.map((position) => position.deposit), (txHash) => picks[txHash.toLowerCase()] ?? null);
  if (needing.length === 0) return null;
  const order: string[] = depositGroup.vaults.map((vault) => vault.id);
  return (
    <div className="pick-grid">
      {needing.map((group) => (
        <article className="pick choice" key={group.txHash}>
          <p className="plain">Which vault did you pick? Only that one received the amount.</p>
          <div className="choice-list">
            {[...group.vaultIds].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((vaultId) => (
              <button
                key={vaultId}
                type="button"
                onClick={() => {
                  rememberPickedVault(account, group.txHash, vaultId);
                  onPicked();
                }}
              >
                {vaultId}
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function PositionTabs({
  tab,
  groups,
  positions,
  onTab,
  suppressEmpty,
}: {
  tab: "current" | "old";
  groups: Record<string, "current" | "old" | "wait">;
  positions: OpenPosition[];
  onTab: (tab: "current" | "old") => void;
  suppressEmpty: boolean;
}) {
  const known = positions.every((position) => groups[positionKey(position.deposit)] !== undefined);
  const waiting = positions.some((position) => groups[positionKey(position.deposit)] === "wait");
  const visible = positions.filter((position) => groups[positionKey(position.deposit)] === tab).length;
  return (
    <>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "current"} onClick={() => onTab("current")}>
          Current
        </button>
        <button type="button" role="tab" aria-selected={tab === "old"} onClick={() => onTab("old")}>
          Old
        </button>
      </div>
      {known && !waiting && visible === 0 && !suppressEmpty ? (
        <p className="plain">{tab === "current" ? "No positions yet." : "No finished positions."}</p>
      ) : null}
    </>
  );
}

function PositionCard({
  tab,
  account,
  position,
  claimTx,
  now,
  busy,
  onClaim,
  onQuit,
  onWithdrawn,
  onGroup,
}: {
  tab: "current" | "old";
  account: Address;
  position: OpenPosition;
  claimTx: Hex | null;
  now: number;
  busy: boolean;
  onClaim: () => void;
  onQuit: () => void;
  onWithdrawn: () => void;
  onGroup: (key: string, group: "current" | "old" | "wait") => void;
}) {
  const { deposit, batch } = position;
  const key = positionKey(deposit);
  const tracksShares = claimTx !== null && deposit.direction === "deposit";
  const held = usePosition(account, tracksShares ? deposit.vaultId : null);
  const [withdrawHash, setWithdrawHash] = useState<Hex | null>(null);
  const view = cardView({
    claimed: claimTx !== null,
    direction: deposit.direction,
    state: batch.state,
    actions: batch.actions,
    dispatchableAt: Number(batch.dispatchableAt),
    now,
  });
  const group = positionGroup({
    claim: view.claim,
    quit: view.quit,
    state: batch.state,
    shares: sharePlace(tracksShares, held.state, held.settled, withdrawHash !== null),
  });
  useEffect(() => {
    onGroup(key, group);
  }, [onGroup, key, group]);
  if (group === "wait" || group !== tab) return null;
  return (
    <article className="pick">
      <div className="pick-top">
        <span className="pick-name">{deposit.vaultId}</span>
        <span className="state">{view.label}</span>
      </div>
      <dl className="stats">
        <div>
          <dt>Batch</dt>
          <dd>{batch.batchId.toString()}</dd>
        </div>
        <div>
          <dt>State</dt>
          <dd>{view.label}</dd>
        </div>
      </dl>
      <p className="plain">{view.line}</p>
      <div className="hash-row">
        <p className="hash">
          <span>{deposit.direction === "redeem" ? "Withdraw" : "Deposit"}</span>
          <TxLink hash={deposit.txHash} />
        </p>
        {claimTx ? (
          <p className="hash">
            <span>Claim</span>
            <TxLink hash={claimTx} />
          </p>
        ) : null}
      </div>
      {view.claim || view.quit ? (
        <div className="actions">
          {view.claim ? (
            <button type="button" disabled={busy} onClick={onClaim}>
              {busy ? "Waiting for your signature" : "Claim"}
            </button>
          ) : null}
          {view.quit ? (
            <button type="button" disabled={busy} onClick={onQuit}>
              {busy ? "Waiting for your signature" : "Quit"}
            </button>
          ) : null}
        </div>
      ) : null}
      {tracksShares ? (
        <PositionAmount
          account={account}
          vaultId={deposit.vaultId}
          held={held}
          withdrawHash={withdrawHash}
          onSent={setWithdrawHash}
          onWithdrawn={onWithdrawn}
        />
      ) : null}
    </article>
  );
}

function sharePlace(
  tracksShares: boolean,
  state: PositionState,
  settled: boolean,
  sent: boolean,
): "na" | "wait" | "open" | "spent" {
  if (!tracksShares) return "na";
  if (sent) return "spent";
  if (state.status === "decrypted") return state.amount > BigInt(0) ? "open" : "spent";
  if (!settled) return "wait";
  return "open";
}

function PositionAmount({
  account,
  vaultId,
  held,
  withdrawHash,
  onSent,
  onWithdrawn,
}: {
  account: Address;
  vaultId: string;
  held: { state: PositionState; reveal: () => Promise<void> };
  withdrawHash: Hex | null;
  onSent: (hash: Hex) => void;
  onWithdrawn: () => void;
}) {
  const position = held;
  const revealed =
    position.state.status === "decrypted"
      ? formatPosition(position.state.amount, position.state.decimals)
      : null;
  const decimals = position.state.status === "decrypted" ? position.state.decimals : 6;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sent = withdrawHash !== null;
  const nothingToWithdraw = position.state.status === "decrypted" && position.state.amount === BigInt(0);

  async function withdraw() {
    if (!revealed || sent) return;
    const vault = catalog.find((item) => item.id === vaultId);
    if (!vault) {
      setError("That vault is not in the catalog.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await redeemShares(account, vault, parseShares(revealed, decimals));
    onSent(result.hash);
    onWithdrawn();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The wallet rejected the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="amount">
        <span className="stat-label">
          Position
          <InfoTip text={positionNote} />
        </span>
        {position.state.status === "decrypted" ? (
          <span className="figure">
            {`${revealed} ${position.state.symbol}`}
            <InfoTip
              place="end"
              text="Withdraw sends these shares into a redeem batch. After that batch settles, claim it and confidential USDC comes back."
            />
          </span>
        ) : null}
      </p>
      {position.state.status === "decrypted" ? null : (
        <div className="actions">
          <button type="button" disabled={position.state.status === "loading"} onClick={() => void position.reveal()}>
            {position.state.status === "loading" ? "Waiting for your signature" : "Decrypt position"}
          </button>
        </div>
      )}
      {position.state.status === "error" ? <p className="error">{position.state.message}</p> : null}
      {revealed ? (
        <div className="actions">
          <button type="button" disabled={busy || sent || nothingToWithdraw} onClick={() => void withdraw()}>
            {busy ? "Waiting for your signature" : sent ? "Withdrawn" : "Withdraw"}
          </button>
        </div>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      {withdrawHash ? (
        <p className="hash">
          <span>Withdraw</span>
          <TxLink hash={withdrawHash} />
        </p>
      ) : null}
    </>
  );
}

function parseShares(value: string, decimals: number): bigint {
  try {
    return parseUnits(value.trim(), decimals);
  } catch {
    throw new Error("Enter a share amount.");
  }
}

function InfoTip({ text, place = "start" }: { text: string; place?: "start" | "end" }) {
  const [pinned, setPinned] = useState(false);
  const side = place === "start" ? " left" : " end";
  return (
    <span className={pinned ? `info${side} open` : `info${side}`} onClick={() => setPinned((value) => !value)}>
      <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="8" cy="5" r="0.8" fill="currentColor" />
        <path d="M8 7.4v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="tip" role="tooltip">
        {text}
      </span>
    </span>
  );
}

function TxLine({ label, hash }: { label: string; hash: Hex }) {
  return (
    <p className="hash">
      <span>{label}</span>
      <TxLink hash={hash} />
    </p>
  );
}

function TxLink({ hash }: { hash: Hex }) {
  return (
    <a href={`https://sepolia.etherscan.io/tx/${hash}`} target="_blank" rel="noopener noreferrer" title={hash}>
      <span className="tx">{shortHash(hash)}</span>
      <ExternalIcon />
    </a>
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 5h5v5" />
      <path d="M19 5 10 14" />
      <path d="M19 13v6H5V5h6" />
    </svg>
  );
}

function shortHash(hash: Hex): string {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

function requireAccount(account: Address | null): Address {
  if (!account) throw new Error("Connect a wallet first.");
  return account;
}

async function runMenuAction(
  kind: "connect" | "mint" | "shield",
  action: () => Promise<void>,
  setBusy: (busy: "connect" | "mint" | "shield" | null) => void,
  setError: (message: string | null) => void,
) {
  setBusy(kind);
  setError(null);
  try {
    await action();
  } catch (cause) {
    setError(cause instanceof Error ? cause.message : "The wallet rejected the request.");
  } finally {
    setBusy(null);
  }
}
