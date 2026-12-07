import assert from "node:assert/strict";
import test from "node:test";
import { clearConfidentialBalanceSession, loadConfidentialBalance } from "../lib/balance/session.ts";
import { cUsdc } from "../lib/vaults/catalog.ts";

const holder = "0x86AE120DFf0967Fdb20ADa7629976A759A6FdEdf";
const other = "0x0000000000000000000000000000000000000001";

test("a cUSDC holder is decrypted once and a later read does not sign again", async () => {
  clearConfidentialBalanceSession();
  let permits = 0;
  let reads = 0;
  const reader = {
    grantPermit: async () => {
      permits += 1;
    },
    balanceOf: async () => {
      reads += 1;
      return 1_000_000n;
    },
  };

  const first = await loadConfidentialBalance(holder, cUsdc, reader);
  const second = await loadConfidentialBalance(holder, cUsdc, reader);

  assert.equal(first, 1_000_000n);
  assert.equal(second, 1_000_000n);
  assert.equal(permits, 1);
  assert.equal(reads, 1);
});

test("another account signs its own permit", async () => {
  clearConfidentialBalanceSession();
  const signed = [];
  const reader = {
    grantPermit: async () => {
      signed.push("permit");
    },
    balanceOf: async (account) => (account === holder ? 1_000_000n : 2n),
  };

  assert.equal(await loadConfidentialBalance(holder, cUsdc, reader), 1_000_000n);
  assert.equal(await loadConfidentialBalance(other, cUsdc, reader), 2n);
  assert.equal(signed.length, 2);
});

test("a failed decrypt can retry without signing a second permit", async () => {
  clearConfidentialBalanceSession();
  let permits = 0;
  let reads = 0;
  const reader = {
    grantPermit: async () => {
      permits += 1;
    },
    balanceOf: async () => {
      reads += 1;
      if (reads === 1) throw new Error("The balance could not be decrypted.");
      return 1_000_000n;
    },
  };

  await assert.rejects(() => loadConfidentialBalance(holder, cUsdc, reader), /could not be decrypted/);
  assert.equal(await loadConfidentialBalance(holder, cUsdc, reader), 1_000_000n);
  assert.equal(permits, 1);
  assert.equal(reads, 2);
});
