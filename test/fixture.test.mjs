import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseRecordedRun, parseRun } from "../lib/fixture/schema.ts";

const example = JSON.parse(
  readFileSync(
    new URL("../fixtures/run.example.json", import.meta.url),
    "utf8",
  ),
);

test("example fixture is a valid sample run", () => {
  const run = parseRun(example);
  assert.equal(run.partner, "My private yield");
  assert.equal(run.network, "sepolia");
  assert.equal(run.steps.length, 3);
  const decrypt = run.steps[2];
  assert.ok(decrypt);
  assert.equal(decrypt.kind, "decrypt");
  assert.equal(decrypt.txHash, null);
});

test("a step other than decrypt needs a transaction hash", () => {
  const broken = structuredClone(example);
  broken.steps[1].txHash = null;
  assert.throws(() => parseRun(broken), /transaction hash/);
});

test("the demo refuses the example fixture", () => {
  assert.throws(
    () => parseRecordedRun(example, "fixtures/run.example.json"),
    /does not load it/,
  );
});
