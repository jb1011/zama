"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Address, Hex } from "viem";
import { positionKey, useBatchTracker, type OpenPosition } from "../hooks/useBatchTracker";
import { usePosition } from "../hooks/usePosition";
import { formatPosition, positionNote } from "../lib/demo/position-view";
import { cardView } from "../lib/demo/track-view";
import { connectedAccount, connectWallet, watchAccounts } from "../lib/vaults/deposit";

export function PositionsPanel() {
  const [account, setAccount] = useState<Address | null>(null);
  const [busyConnect, setBusyConnect] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const track = useBatchTracker(account);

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

  return (
    <section className="panel">
      <header className="top">
        <div>
          <p className="mark">Sepolia</p>
          <h1>
            <Link href="/">Tidewater</Link>
          </h1>
        </div>
        <div className="header-actions">
          <Link className="ghost current" href="/positions" aria-current="page">
            My positions
          </Link>
          <button
            type="button"
            className="solid"
            disabled={busyConnect}
            onClick={() => {
              setBusyConnect(true);
              setConnectError(null);
              connectWallet()
                .then(setAccount)
                .catch((cause: unknown) => setConnectError(cause instanceof Error ? cause.message : "The wallet rejected the request."))
                .finally(() => setBusyConnect(false));
            }}
          >
            {account ? shorten(account) : "Connect wallet"}
          </button>
        </div>
      </header>
      <p className="lead">Positions you still hold.</p>
      {connectError ? <p className="error">{connectError}</p> : null}
      {!account ? <p className="plain">Connect a wallet to see your positions.</p> : null}
      {account && (track.status.kind === "idle" || track.status.kind === "loading") ? <p className="plain">Reading your positions.</p> : null}
      {track.status.kind === "empty" ? <p className="plain">You have no open position in these vaults.</p> : null}
      {track.status.kind === "error" ? <p className="error">{track.status.message}</p> : null}
      {track.claimHash ? <TxLine label="Claim" hash={track.claimHash} /> : null}
      {track.quitHash ? <TxLine label="Quit" hash={track.quitHash} /> : null}
      {track.actionError ? <p className="error">{track.actionError}</p> : null}
      {track.status.kind === "ready" && account ? (
        <div className="pick-grid">
          {track.status.positions.map((position) => (
            <PositionCard
              key={positionKey(position.deposit)}
              account={account}
              position={position}
              claimTx={position.claimTx ?? track.localClaims[positionKey(position.deposit)] ?? null}
              now={track.now}
              busy={track.busyId === positionKey(position.deposit)}
              onClaim={() => void track.claim(position)}
              onQuit={() => void track.quit(position)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function PositionCard({
  account,
  position,
  claimTx,
  now,
  busy,
  onClaim,
  onQuit,
}: {
  account: Address;
  position: OpenPosition;
  claimTx: Hex | null;
  now: number;
  busy: boolean;
  onClaim: () => void;
  onQuit: () => void;
}) {
  const { deposit, batch } = position;
  const view = cardView({
    claimed: claimTx !== null,
    state: batch.state,
    actions: batch.actions,
    dispatchableAt: Number(batch.dispatchableAt),
    now,
  });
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
          <span>Deposit</span>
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
      {claimTx ? <PositionAmount account={account} vaultId={deposit.vaultId} /> : null}
    </article>
  );
}

function PositionAmount({ account, vaultId }: { account: Address; vaultId: string }) {
  const position = usePosition(account, vaultId);
  return (
    <>
      <p className="amount">
        <span className="stat-label">
          Position
          <InfoTip text={positionNote} />
        </span>
        {position.state.status === "decrypted"
          ? `${formatPosition(position.state.amount, position.state.decimals)} ${position.state.symbol}`
          : null}
      </p>
      {position.state.status === "decrypted" ? null : (
        <div className="actions">
          <button type="button" disabled={position.state.status === "loading"} onClick={() => void position.reveal()}>
            {position.state.status === "loading" ? "Waiting for your signature" : "Decrypt position"}
          </button>
        </div>
      )}
      {position.state.status === "error" ? <p className="error">{position.state.message}</p> : null}
    </>
  );
}

function InfoTip({ text }: { text: string }) {
  const [pinned, setPinned] = useState(false);
  return (
    <span className={pinned ? "info left open" : "info left"} onClick={() => setPinned((value) => !value)}>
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

function shorten(account: Address): string {
  return `${account.slice(0, 6)}…${account.slice(-4)}`;
}
