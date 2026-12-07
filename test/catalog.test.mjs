import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../lib/vaults/catalog.ts", import.meta.url), "utf8");

const ids = [
  "bitwise-usdc-rwa-lending",
  "gauntlet-usdc-frontier",
  "rockawayx-usdc-high-yield",
  "steakhouse-usdc-high-yield",
  "wintermute-usdc-pendle-looping",
  "wintermute-usdc-prime",
  "wintermute-usdc-select",
];

test("catalog lists the seven USDC vaults and no group", () => {
  for (const id of ids) assert.match(source, new RegExp(id));
  assert.equal(source.includes("defineVaultGroup"), false);
  assert.equal(source.includes("gauntlet-usdc-frontier-v2"), false);
});
