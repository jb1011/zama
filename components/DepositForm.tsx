import { FactGroups, type FactGroups as FactGroupsProps } from "./FactGroups";
import { formatUsdc } from "./formatUsdc";

export function DepositForm({
  vaultId,
  amount,
  facts,
}: {
  vaultId: string;
  amount: string;
  facts: FactGroupsProps;
}) {
  return (
    <section className="card">
      <h2>Deposit</h2>
      <p className="plain">Vault {vaultId}. The vault stays public. The amount is encrypted.</p>
      <p className="amount">
        <span>Amount in USDC</span>
        {formatUsdc(amount)}
      </p>
      <FactGroups {...facts} />
    </section>
  );
}
