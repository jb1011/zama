import { FactGroups, type FactGroups as FactGroupsProps } from "./FactGroups";

export type TrackerStep = {
  id: string;
  label: string;
  actor: "user" | "keeper" | "protocol";
};

const actors = {
  user: "You",
  keeper: "A keeper",
  protocol: "The protocol",
} as const;

export function BatchTracker({
  steps,
  facts,
}: {
  steps: TrackerStep[];
  facts: FactGroupsProps;
}) {
  return (
    <section className="card">
      <h2>Batch</h2>
      <ol className="steps">
        {steps.map((step) => (
          <li key={step.id}>
            <span>{step.label}</span>
            <span className="state">{actors[step.actor]}</span>
          </li>
        ))}
      </ol>
      <FactGroups {...facts} />
    </section>
  );
}
