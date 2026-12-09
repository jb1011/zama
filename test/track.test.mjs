import assert from "node:assert/strict";
import test from "node:test";
import { cardView, dispatchLine, groupStep, holdsDeposit, picksNeeded, positionGroup, shownDeposits, trackerButtons } from "../lib/demo/track-view.ts";

const ZERO = "0x0000000000000000000000000000000000000000000000000000000000000000";

test("a position is held only while the deposit handle is still present", () => {
  assert.equal(holdsDeposit(null), false);
  assert.equal(holdsDeposit("0x"), false);
  assert.equal(holdsDeposit(ZERO), false);
  assert.equal(holdsDeposit("0x1c43f7d1c87b6ef78d7c2219e2c305c8d9f9dc386fff0000000000aa36a70500"), true);
});

test("a claimed withdraw returns confidential USDC", () => {
  const claimed = cardView({
    claimed: true,
    direction: "redeem",
    state: "finalized",
    actions: ["claim"],
    dispatchableAt: 1,
    now: 1,
  });
  assert.equal(claimed.claim, false);
  assert.equal(claimed.line, "You claimed this withdraw. Confidential USDC is back in your balance.");
});

test("a claim from this wallet changes the card", () => {
  const claimed = cardView({ claimed: true, state: "finalized", actions: ["claim"], dispatchableAt: 1, now: 1 });
  assert.equal(claimed.claim, false);
  assert.equal(claimed.label, "Claimed");
  assert.equal(claimed.line, "You claimed this batch. The shares are now in the vault.");
  const open = cardView({ claimed: false, state: "finalized", actions: ["claim"], dispatchableAt: 1, now: 1 });
  assert.equal(open.claim, true);
  assert.equal(open.label, "Finalized");
});

test("claim is offered only for a finalized batch that still has a deposit", () => {
  assert.deepEqual(trackerButtons("finalized", ["claim"]), { claim: true, quit: false });
  assert.deepEqual(trackerButtons("finalized", []), { claim: false, quit: false });
  assert.deepEqual(trackerButtons("dispatched", ["claim"]), { claim: false, quit: false });
});

test("quit is offered only for a canceled batch", () => {
  assert.deepEqual(trackerButtons("canceled", ["quit"]), { claim: false, quit: true });
  assert.deepEqual(trackerButtons("pending", ["quit"]), { claim: false, quit: false });
  assert.deepEqual(trackerButtons("canceled", []), { claim: false, quit: false });
});

test("a card with something to do stays current", () => {
  assert.equal(positionGroup({ claim: true, quit: false, state: "finalized", shares: "na" }), "current");
  assert.equal(positionGroup({ claim: false, quit: true, state: "canceled", shares: "na" }), "current");
  assert.equal(positionGroup({ claim: false, quit: false, state: "finalized", shares: "open" }), "current");
  assert.equal(positionGroup({ claim: false, quit: false, state: "pending", shares: "na" }), "current");
  assert.equal(positionGroup({ claim: false, quit: false, state: "dispatched", shares: "na" }), "current");
});

test("a finished card with nothing to press is old", () => {
  assert.equal(positionGroup({ claim: false, quit: false, state: "finalized", shares: "spent" }), "old");
  assert.equal(positionGroup({ claim: false, quit: false, state: "finalized", shares: "na" }), "old");
  assert.equal(positionGroup({ claim: false, quit: false, state: "finalized", shares: "wait" }), "wait");
});

test("a shared deposit lists only the vault that was picked", () => {
  const rows = [
    { vaultId: "bitwise", direction: "deposit", txHash: "0xabc" },
    { vaultId: "gauntlet", direction: "deposit", txHash: "0xabc" },
    { vaultId: "rockaway", direction: "deposit", txHash: "0xdef" },
    { vaultId: "steakhouse", direction: "redeem", txHash: "0xabc" },
  ];
  const picked = shownDeposits(rows, (txHash) => (txHash === "0xabc" ? "gauntlet" : null));
  assert.deepEqual(picked.map((row) => row.vaultId), ["gauntlet", "rockaway", "steakhouse"]);
  assert.deepEqual(shownDeposits(rows, () => null).map((row) => row.vaultId), ["rockaway", "steakhouse"]);
  assert.deepEqual(picksNeeded(rows, () => null).map((group) => group.vaultIds), [["bitwise", "gauntlet"]]);
  assert.deepEqual(picksNeeded(rows, (txHash) => (txHash === "0xabc" ? "gauntlet" : null)), []);
});

test("claim skips canceled legs and waits while another batch is still settling", () => {
  assert.equal(groupStep("claim", [{ claimed: false, state: "finalized" }]), "go");
  assert.equal(groupStep("claim", [{ claimed: false, state: "finalized" }, { claimed: false, state: "pending" }]), "wait");
  assert.equal(groupStep("claim", [{ claimed: false, state: "finalized" }, { claimed: false, state: "canceled" }]), "go");
  assert.equal(groupStep("claim", [{ claimed: false, state: "finalized" }, { claimed: false, state: "canceled" }, { claimed: false, state: "pending" }]), "wait");
  assert.equal(groupStep("claim", [{ claimed: true, state: "finalized" }, { claimed: false, state: "finalized" }]), "go");
  assert.equal(groupStep("quit", [{ claimed: false, state: "canceled" }, { claimed: false, state: "pending" }]), "go");
  assert.equal(groupStep("quit", [{ claimed: false, state: "canceled" }, { claimed: false, state: "dispatched" }]), "wait");
});

test("the dispatch line counts down only while the batch is pending", () => {
  assert.equal(dispatchLine("pending", 1_000, 940), "A keeper can dispatch this batch in 1 minute and 0 seconds.");
  assert.equal(dispatchLine("pending", 1_000, 1_000), "A keeper can dispatch this batch.");
  assert.equal(dispatchLine("finalized", 1_000, 1), "This batch has settled.");
  assert.equal(dispatchLine("canceled", 1_000, 1), "This batch was canceled. Quit returns the deposit.");
});
