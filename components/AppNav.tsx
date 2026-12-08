"use client";

import type { Address } from "viem";
import { AccountMenu } from "./AccountMenu";
import { SiteHeader } from "./SiteHeader";

type MenuBusy = "connect" | "mint" | "shield" | null;

export function AppNav({
  current,
  account,
  busy,
  onConnect,
  onMint,
  onShield,
}: {
  current: "vaults" | "positions";
  account: Address | null;
  busy: MenuBusy;
  onConnect: () => void;
  onMint: () => void;
  onShield: () => void;
}) {
  return (
    <SiteHeader
      current={current}
      trailing={
        <AccountMenu account={account} busy={busy} onConnect={onConnect} onMint={onMint} onShield={onShield} />
      }
    />
  );
}
