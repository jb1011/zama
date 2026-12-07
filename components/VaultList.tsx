import { FactGroups, type FactGroups as FactGroupsProps } from "./FactGroups";

export type VaultChoice = {
  id: string;
  selected: boolean;
};

// The id is the deployment the user calls, so the choice is public. The amount is not part of this list.
export function VaultList({ vaults, facts }: { vaults: VaultChoice[]; facts: FactGroupsProps }) {
  return (
    <section className="card">
      <h2>Vaults</h2>
      <ul className="vaults preview-vaults">
        {vaults.map((vault) => (
          <li key={vault.id} className="vault">
            <input type="radio" name="preview-vault" defaultChecked={vault.selected} />
            <span>{vault.id}</span>
            <span className="state">{vault.selected ? "Chosen in this sample" : "Listed"}</span>
          </li>
        ))}
      </ul>
      <FactGroups {...facts} />
    </section>
  );
}
