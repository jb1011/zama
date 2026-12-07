import { DepositPanel } from "../components/DepositPanel";

export default function HomePage() {
  return (
    <main>
      <p className="mark">Sepolia</p>
      <h1>Tidewater</h1>
      <p className="lead">Yield on USDC through Zama confidential vaults.</p>
      <p className="plain">
        You pick a vault. The amount is encrypted. The vault you picked stays public. Only you can
        decrypt your amount, after you sign a permit.
      </p>
      <p className="note">A batch settles about once an hour. Testnet vaults pay no yield.</p>
      <DepositPanel />
    </main>
  );
}
