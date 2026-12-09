import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { phaseNote, stateAt } from "../lib/demo/replay.ts";
import { parseRun } from "../lib/fixture/schema.ts";

const example = parseRun(
  JSON.parse(
    readFileSync(
      new URL("../fixtures/run.example.json", import.meta.url),
      "utf8",
    ),
  ),
);
const HASH =
  "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

function runWith(kinds) {
  return parseRun({
    partner: "My private yield",
    network: "sepolia",
    vaultId: "bitwise-usdc-rwa-lending",
    steps: kinds.map((kind, index) => ({
      id: `${kind}-${index}`,
      kind,
      label: kind,
      actor:
        kind === "dispatch"
          ? "keeper"
          : kind === "finalize" || kind === "cancel"
            ? "protocol"
            : "user",
      txHash: kind === "decrypt" || kind === "cancel" ? null : HASH,
      chainId: 11155111,
      blockNumber: null,
      batchId: kind === "mint" || kind === "shield" ? null : 1,
      vaultId:
        kind === "mint" || kind === "shield"
          ? null
          : "bitwise-usdc-rwa-lending",
      timestamp: "2026-12-07T13:00:00.000Z",
      explorerUrl: null,
    })),
  });
}

test("the example run walks forward one step at a time", () => {
  assert.equal(stateAt(example, -1), "idle");
  assert.equal(stateAt(example, 0), "shielding");
  assert.equal(stateAt(example, 1), "depositing");
  assert.equal(stateAt(example, 2), "depositing");
});

test("a settled run moves from the open batch to pending and then settled", () => {
  const run = runWith([
    "mint",
    "shield",
    "deposit",
    "dispatch",
    "finalize",
    "claim",
    "decrypt",
  ]);
  assert.deepEqual(
    run.steps.map((_, index) => stateAt(run, index)),
    [
      "idle",
      "shielding",
      "depositing",
      "pending",
      "settled",
      "settled",
      "settled",
    ],
  );
});

test("each phase has a sentence for the replay", () => {
  assert.equal(phaseNote("idle"), "Nothing is in a vault yet.");
  assert.equal(
    phaseNote("shielding"),
    "The USDC is wrapped as cUSDC. The wrap amount is public.",
  );
  assert.equal(
    phaseNote("depositing"),
    "The deposit sits in the open batch. The amount is encrypted.",
  );
  assert.equal(
    phaseNote("pending"),
    "A keeper has dispatched the batch. It is waiting to settle.",
  );
  assert.equal(phaseNote("settled"), "The batch is settled.");
  assert.equal(phaseNote("canceled"), "The batch timed out.");
});

test("a canceled batch returns to idle only when the user quits", () => {
  const canceled = runWith(["deposit", "dispatch", "cancel"]);
  assert.deepEqual(
    canceled.steps.map((_, index) => stateAt(canceled, index)),
    ["depositing", "pending", "canceled"],
  );

  const recovered = runWith(["deposit", "dispatch", "cancel", "quit"]);
  assert.equal(stateAt(recovered, 3), "idle");

  const earlyQuit = runWith(["deposit", "quit"]);
  assert.equal(stateAt(earlyQuit, 1), "depositing");
});
