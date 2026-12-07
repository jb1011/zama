"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { parseUnits, type Address, type Hex } from "viem";
import { useOpenBatches } from "../hooks/useOpenBatches";
import { catalog, type CatalogVault } from "../lib/vaults/catalog";
import { connectedAccount, connectWallet, depositUsdc, mintUsdc, shieldUsdc, watchAccounts, type VaultRead } from "../lib/vaults/deposit";

const USDC_DECIMALS = 6;

type Busy = "connect" | "mint" | "shield" | "deposit" | null;

export function DepositPanel() {
  const [account, setAccount] = useState<Address | null>(null);
  const [vaultId, setVaultId] = useState<string>(firstVault().id);
  const [amount, setAmount] = useState("1.00");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [mintHash, setMintHash] = useState<Hex | null>(null);
  const [shieldHash, setShieldHash] = useState<Hex | null>(null);
  const [depositHash, setDepositHash] = useState<Hex | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [modal, setModal] = useState(false);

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

  useEffect(() => {
    if (!modal) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && busy !== "deposit") setModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, busy]);

  const selected = catalog.find((vault) => vault.id === vaultId) ?? firstVault();

  async function run(kind: Busy, action: () => Promise<void>) {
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

  return (
    <section className="panel">
      <header className="top">
        <div>
          <p className="mark">Sepolia</p>
          <h1>Tidewater</h1>
        </div>
        <div className="header-actions">
          <Link className="ghost" href="/positions">
            My positions
          </Link>
          <button type="button" className="ghost" disabled={!account || busy !== null} onClick={() => run("mint", () => mint(account, amount, setMintHash))}>
            {busy === "mint" ? "Minting" : "Mint mock USDC"}
          </button>
          <button type="button" className="ghost" disabled={!account || busy !== null} onClick={() => run("shield", () => shield(account, amount, setShieldHash))}>
            {busy === "shield" ? "Shielding" : "Shield into cUSDC"}
          </button>
          <button type="button" className="solid" disabled={busy !== null} onClick={() => run("connect", async () => setAccount(await connectWallet()))}>
            {account ? shorten(account) : "Connect wallet"}
          </button>
        </div>
      </header>
      <p className="lead">Yield on USDC through Zama confidential vaults.</p>

      <VaultCards
          account={account}
          amount={amount}
          setAmount={setAmount}
          busy={busy}
          error={error}
          vaultId={vaultId}
          modal={modal}
          onOpen={(id) => {
            setVaultId(id);
            setError(null);
            setModal(true);
          }}
          onClose={() => {
            if (busy !== "deposit") setModal(false);
          }}
          onDeposit={(vault) =>
            run("deposit", async () => {
              await deposit(account, vault, amount, setDepositHash, setBatchId);
              setModal(false);
            })
          }
      />

      {mintHash ? <TxLine label="Mint, public" hash={mintHash} /> : null}
      {shieldHash ? <TxLine label="Shield, public" hash={shieldHash} /> : null}
      {depositHash ? (
        <div className="result">
          <TxLine label="Deposit, encrypted" hash={depositHash} />
          <p className="plain">
            Vault {selected.id}. Batch {batchId}. Paste the deposit hash into notes/run.md.
          </p>
        </div>
      ) : null}
      {!modal && error ? <p className="error">{error}</p> : null}
      <footer className="fine">
        <p>The amount is encrypted. The vault you pick stays public. Only you can decrypt your amount, after you sign a permit.</p>
        <p>Mint and shield are public. Doing them just before the deposit lets an observer bound the amount.</p>
        <p>A batch settles about once an hour. Nothing here can speed that up. Testnet pays no yield. Tidewater has no deal with the firms named on these vaults.</p>
      </footer>
    </section>
  );
}

function VaultCards({
  account,
  amount,
  setAmount,
  busy,
  error,
  vaultId,
  modal,
  onOpen,
  onClose,
  onDeposit,
}: {
  account: Address | null;
  amount: string;
  setAmount: (value: string) => void;
  busy: Busy;
  error: string | null;
  vaultId: string;
  modal: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
  onDeposit: (vault: CatalogVault) => void;
}) {
  const { rows, error: loadError } = useOpenBatches();
  const selected = catalog.find((vault) => vault.id === vaultId) ?? firstVault();
  const selectedRead = rows?.find((read) => read.id === selected.id) ?? null;
  const blocked = selectedRead === null || selectedRead.paused || selectedRead.error !== null;

  if (loadError) return <p className="error">{loadError}</p>;
  if (!rows) return <p className="lead">Reading the open batches.</p>;

  return (
    <>
      <div className="pick-grid">
        {catalog.map((vault) => {
          const read = rows.find((item) => item.id === vault.id);
          const label = vaultLabel(read);
          return (
            <button
              key={vault.id}
              type="button"
              className={vault.id === selected.id && modal ? "pick selected" : "pick"}
              disabled={label !== "Open" || busy !== null}
              onClick={() => onOpen(vault.id)}
            >
              <div className="pick-top">
                <span className="pick-name">{read?.name ?? vault.id}</span>
                <span className="state">{label}</span>
              </div>
              <p className="pick-id">{vault.id}</p>
              <dl className="stats">
                <div>
                  <dt>TVL</dt>
                  <dd>{read?.totalAssets ? `${read.totalAssets} USDC` : "Reading"}</dd>
                </div>
                <div>
                  <dt>APR</dt>
                  <dd>No yield on testnet</dd>
                </div>
                <div>
                  <dt>Batch</dt>
                  <dd>{read?.batchId ?? "None"}</dd>
                </div>
                <div>
                  <dt>
                    <span className="stat-label">
                      State
                      <StateInfo state={read?.state ?? null} />
                    </span>
                  </dt>
                  <dd>{stateLabel(read?.state ?? null)}</dd>
                </div>
              </dl>
            </button>
          );
        })}
      </div>
      {modal ? (
        <div className="modal-back" onClick={onClose}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="deposit-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-top">
              <h2 id="deposit-title">{selectedRead?.name ?? selected.id}</h2>
              <button type="button" className="modal-close" disabled={busy === "deposit"} onClick={onClose}>
                Close
              </button>
            </div>
            <p className="pick-id">{selected.id}</p>
            <p className="plain">The amount is encrypted. This vault stays public.</p>
            <label className="field">
              Amount in USDC
              <input value={amount} inputMode="decimal" autoFocus onChange={(event) => setAmount(event.target.value)} />
            </label>
            <div className="actions">
              <button type="button" disabled={!account || busy !== null || blocked} onClick={() => onDeposit(selected)}>
                {busy === "deposit" ? "Waiting for your signature" : "Deposit"}
              </button>
            </div>
            {error ? <p className="error">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

function TxLine({ label, hash }: { label: string; hash: Hex }) {
  return (
    <p className="hash">
      <span>{label}</span>
      <a href={`https://sepolia.etherscan.io/tx/${hash}`}>{hash}</a>
    </p>
  );
}

function vaultLabel(read: VaultRead | undefined): string {
  if (!read) return "Reading";
  if (read.error) return "Unavailable";
  if (read.paused) return "Paused";
  return "Open";
}

function StateInfo({ state }: { state: VaultRead["state"] }) {
  const [pinned, setPinned] = useState(false);
  return (
    <span
      className={pinned ? "info open" : "info"}
      onClick={(event) => {
        event.stopPropagation();
        setPinned((value) => !value);
      }}
    >
      <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="8" cy="5" r="0.8" fill="currentColor" />
        <path d="M8 7.4v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="tip" role="tooltip">
        {stateHelp(state)}
      </span>
    </span>
  );
}

function stateLabel(state: VaultRead["state"]): string {
  if (state === "pending") return "Pending";
  if (state === "dispatched") return "Dispatched";
  if (state === "finalized") return "Finalized";
  if (state === "canceled") return "Canceled";
  return "None";
}

function stateHelp(state: VaultRead["state"]): string {
  if (state === "pending") return "Deposits can still join this batch. Dispatch comes later.";
  if (state === "dispatched") return "A keeper dispatched this batch. The protocol still publishes the sum, then anyone can finalize it.";
  if (state === "finalized") return "This batch has settled.";
  if (state === "canceled") return "The settlement window passed with no finalize. The depositor can quit and take the deposit back.";
  return "The chain did not return a state for this batch.";
}

async function mint(account: Address | null, amount: string, setHash: (hash: Hex) => void) {
  if (!account) throw new Error("Connect a wallet first.");
  setHash(await mintUsdc(account, parseAmount(amount)));
}

async function shield(account: Address | null, amount: string, setHash: (hash: Hex) => void) {
  if (!account) throw new Error("Connect a wallet first.");
  setHash(await shieldUsdc(account, parseAmount(amount)));
}

async function deposit(
  account: Address | null,
  vault: CatalogVault,
  amount: string,
  setHash: (hash: Hex) => void,
  setBatch: (batchId: string) => void,
) {
  if (!account) throw new Error("Connect a wallet first.");
  const result = await depositUsdc(account, vault, parseAmount(amount));
  setHash(result.hash);
  setBatch(result.batchId);
}

function firstVault(): CatalogVault {
  const vault = catalog[0];
  if (!vault) throw new Error("The catalog is empty.");
  return vault;
}

function parseAmount(value: string): bigint {
  try {
    return parseUnits(value.trim(), USDC_DECIMALS);
  } catch {
    throw new Error("Enter a USDC amount with at most 6 decimal places.");
  }
}

function shorten(account: Address): string {
  return `${account.slice(0, 6)}…${account.slice(-4)}`;
}
