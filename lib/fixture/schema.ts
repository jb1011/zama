import { z } from "zod";

const kinds = [
  "mint",
  "shield",
  "deposit",
  "dispatch",
  "finalize",
  "claim",
  "decrypt",
  "cancel",
  "quit",
] as const;
const actors = ["user", "keeper", "protocol"] as const;

// A decrypt step is a permit and a read. It has no chain transaction, so the hash may be empty.
// A cancel step is the batch timing out. That is a state change, not always a transaction, so the hash may be empty.
// Every other kind is a transaction, so the hash is required.
function isHex(value: unknown): value is `0x${string}` {
  return typeof value === "string" && /^0x[0-9a-fA-F]+$/.test(value);
}

const txHashSchema = z.custom<`0x${string}`>(
  isHex,
  "Expected a transaction hash.",
);

export const stepSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(kinds),
    label: z.string().min(1),
    actor: z.enum(actors),
    txHash: txHashSchema.nullable(),
    chainId: z.number().int(),
    blockNumber: z.number().int().nullable(),
    batchId: z.number().int().nullable(),
    vaultId: z.string().nullable(),
    timestamp: z.string().min(1),
    explorerUrl: z.string().nullable(),
    publicInfo: z.string().optional(),
  })
  .superRefine((step, ctx) => {
    if (
      step.kind !== "decrypt" &&
      step.kind !== "cancel" &&
      step.txHash === null
    ) {
      ctx.addIssue(
        "A step needs a transaction hash unless its kind is decrypt or cancel.",
      );
    }
  });

export const runSchema = z.object({
  partner: z.literal("My private yield"),
  network: z.literal("sepolia"),
  vaultId: z.string().min(1),
  steps: z.array(stepSchema).min(1),
});

export type Step = z.infer<typeof stepSchema>;
export type Run = z.infer<typeof runSchema>;

// The example file is a sample for tests and for the layout preview. It is not a recorded run.
export const EXAMPLE_FIXTURE_NAME = "run.example.json";

export function parseRun(data: unknown): Run {
  return runSchema.parse(data);
}

export function parseRecordedRun(data: unknown, sourceName: string): Run {
  const base = sourceName.split("/").pop();
  if (base === EXAMPLE_FIXTURE_NAME) {
    throw new Error(
      "The example fixture is a sample. The demo does not load it.",
    );
  }
  return parseRun(data);
}
