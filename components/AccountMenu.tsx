"use client";

import { useEffect, useRef, useState } from "react";
import type { Address } from "viem";

type MenuBusy = "connect" | "mint" | "shield" | null;

export function AccountMenu({
  account,
  busy,
  onConnect,
  onMint,
  onShield,
}: {
  account: Address | null;
  busy: MenuBusy;
  onConnect: () => void;
  onMint: () => void;
  onShield: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="account" ref={root}>
      <button
        type="button"
        className="account-toggle"
        aria-expanded={open}
        aria-label="Account"
        onClick={() => setOpen((value) => !value)}
      >
        <ProfileIcon />
      </button>
      {open ? (
        <div className="account-menu">
          <button type="button" disabled={busy !== null} onClick={onConnect}>
            {busy === "connect" ? "Waiting for your signature" : account ? shorten(account) : "Connect wallet"}
          </button>
          <button type="button" disabled={!account || busy !== null} onClick={onMint}>
            {busy === "mint" ? "Minting" : "Mint mock USDC"}
          </button>
          <button type="button" disabled={!account || busy !== null} onClick={onShield}>
            {busy === "shield" ? "Shielding" : "Shield into cUSDC"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.2 17.4c.9-1.8 2.6-2.7 4.8-2.7s3.9.9 4.8 2.7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function shorten(account: Address): string {
  return `${account.slice(0, 6)}…${account.slice(-4)}`;
}
