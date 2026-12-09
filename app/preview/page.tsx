import example from "../../fixtures/run.example.json";
import { BatchTracker } from "../../components/BatchTracker";
import { SiteHeader } from "../../components/SiteHeader";
import { DepositForm } from "../../components/DepositForm";
import { PositionCard } from "../../components/PositionCard";
import { VaultList } from "../../components/VaultList";
import { parseRun } from "../../lib/fixture/schema";
import { catalog } from "../../lib/vaults/catalog";

const sampleAmount = "1";

const decryptFacts = [
  "You decrypt your own amount, position, and balance after you sign a permit. A permit is your signature, and it lets the decryption service reveal that value to you.",
  "The Zama protocol decrypts one number for the batch, the sum, when the batch is dispatched. The contract checks the proof.",
  "My private yield never receives a key and cannot decrypt your amount.",
  "The vault owner cannot decrypt your amount.",
];

export default function PreviewPage() {
  const run = parseRun(example);
  const deposit = run.steps.find((step) => step.kind === "deposit");
  if (!deposit) throw new Error("The sample has no deposit step.");

  return (
    <>
      <SiteHeader />
      <main>
        <p className="banner">This layout is a sample, not a recorded run.</p>
        <p className="mark">Sepolia</p>
        <h1>My private yield</h1>
        <VaultList
          vaults={catalog.map((vault) => ({
            id: vault.id,
            selected: vault.id === run.vaultId,
          }))}
          facts={{
            publicFacts: [
              "These names are public deployment ids. My private yield has no deal with those firms.",
              `The sample chooses ${run.vaultId}. That choice stays public.`,
            ],
            encryptedFacts: [
              "The amount you deposit is encrypted. This list does not show it.",
            ],
            decryptFacts,
          }}
        />
        <DepositForm
          vaultId={run.vaultId}
          amount={sampleAmount}
          facts={{
            publicFacts: [
              "Your address is public. This sample has no address.",
              `The vault is ${run.vaultId}.`,
              `The sample time is ${formatSampleTime(deposit.timestamp)}.`,
              "The direction is deposit.",
              "The batch id is public. This sample has no batch id.",
              "After settlement, the batch total is public. This sample has no total.",
            ],
            encryptedFacts: [
              "The amount is encrypted until you decrypt it.",
              "Your position, your claim, and your confidential balance stay encrypted.",
              "A batch with one depositor reveals that deposit, because the published sum is that one amount.",
              "Shielding USDC is a public transfer. Doing it just before the deposit lets an observer bound the amount.",
            ],
            decryptFacts,
          }}
        />
        <BatchTracker
          steps={run.steps.map((step) => ({
            id: step.id,
            label: step.label,
            actor: step.actor,
          }))}
          facts={{
            publicFacts: [
              "The batch id, the direction, and the time are public.",
              "A keeper sends dispatch. Anyone may send that call.",
              "The protocol sends the callback that publishes the batch sum.",
              "A batch is dispatched about every 58 minutes. Nothing here can speed that up.",
            ],
            encryptedFacts: [
              "Your amount inside the batch stays encrypted.",
              "A batch with one depositor reveals that deposit, because the published sum is that one amount.",
            ],
            decryptFacts,
          }}
        />
        <PositionCard
          vaultId={run.vaultId}
          amount={sampleAmount}
          revealed={false}
          facts={{
            publicFacts: [`The vault holding the position is ${run.vaultId}.`],
            encryptedFacts: [
              "Your position is encrypted.",
              "Your claim is encrypted.",
              "Your confidential balance is encrypted.",
            ],
            decryptFacts,
          }}
        />
      </main>
    </>
  );
}

function formatSampleTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return (
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}
