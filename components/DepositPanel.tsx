"use client";

import { useEffect, useState } from "react";
import { parseUnits, type Address, type Hex } from "viem";
import { catalog, type CatalogVault } from "../lib/vaults/catalog";
import { connectWallet, depositUsdc, mintUsdc, readVaults, shieldUsdc, type VaultRead } from "../lib/vaults/deposit";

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
      <p className="plain">
        These are public Sepolia deployments. The names are the deployment ids. Tidewater has no deal with those firms.
      </p>
      <p className="plain">
        The deposit amount is encrypted. The vault you pick stays public. Mint and shield are public transfers. Doing them just before the deposit lets an observer bound the amount.
      </p>

      <div className="actions">
        <button type="button" disabled={busy !== null} onClick={() => run("connect", async () => setAccount(await connectWallet()))}>
          {account ? shorten(account) : "Connect wallet"}
        </button>
      </div>

      <fieldset className="vaults" disabled={busy !== null}>
        <legend>Vault</legend>
        {catalog.map((vault) => {
          const read = reads?.find((item) => item.id === vault.id);
          const label = vaultLabel(read);
          return (
            <label key={vault.id} className="vault">
              <input
                type="radio"
                name="vault"
                value={vault.id}
                checked={vault.id === selected.id}
                disabled={label !== "Open"}
                onChange={() => setVaultId(vault.id)}
              />
              <span>{vault.id}</span>
              <span className="state">{reads ? label : "Reading"}</span>
            </label>
          );
        })}
      </fieldset>

      <label className="field">
        Amount in USDC
        <input value={amount} inputMode="decimal" onChange={(event) => setAmount(event.target.value)} />
      </label>

      <div className="actions">
        <button type="button" disabled={!account || busy !== null} onClick={() => run("mint", () => mint(account, amount, setMintHash))}>
          {busy === "mint" ? "Minting" : "Mint mock USDC"}
        </button>
        <button type="button" disabled={!account || busy !== null} onClick={() => run("shield", () => shield(account, amount, setShieldHash))}>
          {busy === "shield" ? "Shielding" : "Shield into cUSDC"}
        </button>
        <button
          type="button"
          disabled={!account || busy !== null || reads === null || paused || unreadable !== null}
          onClick={() => run("deposit", () => deposit(account, selected, amount, setDepositHash, setBatchId))}
        >
          {busy === "deposit" ? "Waiting for your signature" : "Deposit"}
        </button>
      </div>

      <p className="note">One signature sends the encrypted amount to the vault you picked. A batch settles about once an hour. Nothing here can speed that up.</p>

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
      {error ? <p className="error">{error}</p> : null}
      {unreadable ? <p className="error">{unreadable}</p> : null}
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
