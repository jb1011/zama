import { FactGroups, type FactGroups as FactGroupsProps } from "./FactGroups";
import { formatUsdc } from "./formatUsdc";

export function PositionCard({
  vaultId,
  amount,
  revealed,
  facts,
}: {
  vaultId: string;
  amount: string;
  revealed: boolean;
  facts: FactGroupsProps;
}) {
  return (
    <section className="card">
      <h2>Position</h2>
      <p className="plain">Vault {vaultId}.</p>
      <p className="amount">
        <span>Your position</span>
        {revealed ? `${formatUsdc(amount)} USDC` : "Encrypted"}
      </p>
      <FactGroups {...facts} />
    </section>
  );
}
