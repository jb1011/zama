import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("installed SDK version is 3.9.2", () => {
  const pkg = JSON.parse(
    readFileSync(new URL("../node_modules/@zama-fhe/sdk/package.json", import.meta.url), "utf8"),
  );
  assert.equal(pkg.version, "3.9.2");
});

test("single vault deposit overload is in the vault typings", () => {
  const src = readFileSync(
    new URL("../node_modules/@zama-fhe/sdk/dist/esm/vaults/index.d.ts", import.meta.url),
    "utf8",
  );
  assert.match(src, /deposit\(vault: Vault, input: Omit<JoinInput, "account">/);
});
