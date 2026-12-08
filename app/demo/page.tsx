import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { SiteHeader } from "../../components/SiteHeader";
import { parseRecordedRun } from "../../lib/fixture/schema";

export default function DemoPage() {
  const recorded = path.join(process.cwd(), "fixtures", "run.json");
  if (!existsSync(recorded)) {
    return (
      <>
        <SiteHeader />
        <main>
        <p className="mark">Sepolia</p>
        <h1>My privet yield</h1>
        <p className="plain">The run is not recorded yet.</p>
        <p className="note">The sample fixture is not a recorded run, so this page will not show it.</p>
        </main>
      </>
    );
  }

  const run = parseRecordedRun(JSON.parse(readFileSync(recorded, "utf8")), "run.json");
  return (
    <>
      <SiteHeader />
      <main>
      <p className="mark">Sepolia</p>
      <h1>My privet yield</h1>
      <p className="plain">Recorded run for {run.vaultId}. Step by step replay comes later.</p>
      </main>
    </>
  );
}
