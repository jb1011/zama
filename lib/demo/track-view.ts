const EMPTY_DEPOSIT = "0x0000000000000000000000000000000000000000000000000000000000000000";

// A claimed or empty deposit is the zero handle. Anything else is a position this account still holds.
export function holdsDeposit(deposit: string | null): boolean {
  if (deposit === null || deposit === "0x") return false;
  return deposit.toLowerCase() !== EMPTY_DEPOSIT;
}

// Claim and quit come from the chain. A finalized batch can be claimed. A canceled batch can be quit.
export function cardView(input: {
  claimed: boolean;
  direction?: "deposit" | "redeem";
  state: string;
  actions: readonly string[];
  dispatchableAt: number;
  now: number;
}): { claim: boolean; quit: boolean; label: string; line: string } {
  if (input.claimed) {
    return {
      claim: false,
      quit: false,
      label: "Claimed",
      line:
        input.direction === "redeem"
          ? "You claimed this withdraw. Confidential USDC is back in your balance."
          : "You claimed this batch. The shares are now in the vault.",
    };
  }
  const buttons = trackerButtons(input.state, input.actions);
  return { ...buttons, label: batchLabel(input.state), line: dispatchLine(input.state, input.dispatchableAt, input.now) };
}

function batchLabel(state: string): string {
  if (state === "pending") return "Pending";
  if (state === "dispatched") return "Dispatched";
  if (state === "finalized") return "Finalized";
  if (state === "canceled") return "Canceled";
  return "None";
}

// Current means a button can still be used, or the batch is still settling. Old means nothing on the card can be pressed.
export function positionGroup(input: {
  claim: boolean;
  quit: boolean;
  state: string;
  shares: "na" | "wait" | "open" | "spent";
}): "current" | "old" | "wait" {
  if (input.claim || input.quit) return "current";
  if (input.state === "pending" || input.state === "dispatched") return "current";
  if (input.shares === "wait") return "wait";
  if (input.shares === "open") return "current";
  return "old";
}

export function trackerButtons(state: string, actions: readonly string[]): { claim: boolean; quit: boolean } {
  return {
    claim: state === "finalized" && actions.includes("claim"),
    quit: state === "canceled" && actions.includes("quit"),
  };
}

export function dispatchLine(state: string, dispatchableAt: number, now: number): string {
  if (state === "pending") {
    const left = dispatchableAt - now;
    if (left <= 0) return "A keeper can dispatch this batch.";
    const minutes = Math.floor(left / 60);
    const seconds = left % 60;
    const minuteWord = minutes === 1 ? "minute" : "minutes";
    const secondWord = seconds === 1 ? "second" : "seconds";
    return `A keeper can dispatch this batch in ${minutes} ${minuteWord} and ${seconds} ${secondWord}.`;
  }
  if (state === "dispatched") return "A keeper dispatched this batch. The protocol still publishes the sum.";
  if (state === "finalized") return "This batch has settled.";
  if (state === "canceled") return "This batch was canceled. Quit returns the deposit.";
  return "This batch has no state yet.";
}
