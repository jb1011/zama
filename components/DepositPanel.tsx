"use client";

import { useEffect, useState } from "react";
import { parseUnits, type Address, type Hex } from "viem";
import { catalog, type CatalogVault } from "../lib/vaults/catalog";
import { connectedAccount, connectWallet, depositUsdc, mintUsdc, readVaults, shieldUsdc, watchAccounts, type VaultRead } from "../lib/vaults/deposit";

const USDC_DECIMALS = 6;

type Busy = "connect" | "mint" | "shield" | "deposit" | null;

export function DepositPanel() {
  const [account, setAccount] = useState<Address | null>(null);
  const [vaultId, setVaultId] = useState<string>(firstVault().id);
  const [amount, setAmount] = useState("1.00");
  const [reads, setReads] = useState<VaultRead[] | null>(null);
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
    let cancelled = false;
    readVaults()
      .then((next) => {
        if (!cancelled) setReads(next);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "The vault list could not be read.");
      });
    return () => {
      cancelled = true;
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
  const selectedRead = reads?.find((read) => read.id === selected.id);
  const paused = selectedRead?.open?.paused === true || (reads !== null && selectedRead?.open == null);
  const unreadable = selectedRead?.error ?? null;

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

      <div className="pick-grid">
        {catalog.map((vault) => {
          const read = reads?.find((item) => item.id === vault.id);
          const label = vaultLabel(read);
          const open = label === "Open";
          return (
            <button
              key={vault.id}
              type="button"
              className={vault.id === selected.id && modal ? "pick selected" : "pick"}
              disabled={!open || busy !== null}
              onClick={() => {
                setVaultId(vault.id);
                setError(null);
                setModal(true);
              }}
            >
              <div className="pick-top">
                <span className="pick-name">{read?.name ?? vault.id}</span>
                <span className="state">{reads ? label : "Reading"}</span>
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
              </dl>
            </button>
          );
        })}
      </div>

      {modal ? (
        <div
          className="modal-back"
          onClick={() => {
            if (busy !== "deposit") setModal(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deposit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-top">
              <h2 id="deposit-title">{selectedRead?.name ?? selected.id}</h2>
              <button type="button" className="modal-close" disabled={busy === "deposit"} onClick={() => setModal(false)}>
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
              <button
                type="button"
                disabled={!account || busy !== null || reads === null || paused || unreadable !== null}
                onClick={() =>
                  run("deposit", async () => {
                    await deposit(account, selected, amount, setDepositHash, setBatchId);
                    setModal(false);
                  })
                }
              >
                {busy === "deposit" ? "Waiting for your signature" : "Deposit"}
              </button>
            </div>
            {error ? <p className="error">{error}</p> : null}
          </div>
        </div>
      ) : null}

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
      {unreadable ? <p className="error">{unreadable}</p> : null}
      <footer className="fine">
        <p>The amount is encrypted. The vault you pick stays public. Only you can decrypt your amount, after you sign a permit.</p>
        <p>Mint and shield are public. Doing them just before the deposit lets an observer bound the amount.</p>
        <p>A batch settles about once an hour. Nothing here can speed that up. Testnet pays no yield. Tidewater has no deal with the firms named on these vaults.</p>
      </footer>
    </section>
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
  if (!read.open || read.open.paused) return "Paused";
  return "Open";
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
