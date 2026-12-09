import type { Run, Step } from "../fixture/schema.ts";

// The screen state for the one vault in a recorded run.
// Depositing means the deposit is in the open batch. Pending means a keeper has dispatched it and the protocol has not settled it yet.
export type VaultPhase = "idle" | "shielding" | "depositing" | "pending" | "settled" | "canceled";

export function phaseNote(phase: VaultPhase): string {
  switch (phase) {
    case "idle":
      return "Nothing is in a vault yet.";
    case "shielding":
      return "The USDC is wrapped as cUSDC. The wrap amount is public.";
    case "depositing":
      return "The deposit sits in the open batch. The amount is encrypted.";
    case "pending":
      return "A keeper has dispatched the batch. It is waiting to settle.";
    case "settled":
      return "The batch is settled.";
    case "canceled":
      return "The batch timed out.";
  }
}

// stepIndex is the last step included. Pass -1 for the moment before the first step.
export function stateAt(run: Run, stepIndex: number): VaultPhase {
  if (!Number.isInteger(stepIndex) || stepIndex < -1 || stepIndex >= run.steps.length) {
    throw new Error("That step is outside the run.");
  }
  let phase: VaultPhase = "idle";
  for (let index = 0; index <= stepIndex; index += 1) {
    const step = run.steps[index];
    if (step) phase = apply(phase, step.kind);
  }
  return phase;
}

function apply(phase: VaultPhase, kind: Step["kind"]): VaultPhase {
  switch (kind) {
    case "mint":
      return phase;
    case "shield":
      return "shielding";
    case "deposit":
      return "depositing";
    case "dispatch":
      return "pending";
    case "finalize":
    case "claim":
      return "settled";
    case "decrypt":
      // Decrypt reveals a value to the user. It does not move the batch.
      return phase;
    case "cancel":
      return "canceled";
    case "quit":
      // Quit returns the deposit only after the batch is canceled. It is recovery, not another deposit.
      return phase === "canceled" ? "idle" : phase;
  }
}
