import assert from "node:assert/strict";
import test from "node:test";
import { formatPosition, positionNote } from "../lib/demo/position-view.ts";

test("a share balance prints with two decimals", () => {
  assert.equal(formatPosition(1_000_000n, 6), "1.00");
  assert.equal(formatPosition(1_500_000n, 6), "1.50");
  assert.equal(formatPosition(0n, 6), "0.00");
});

test("the position card says only the holder can decrypt it", () => {
  assert.match(positionNote, /Only you can decrypt this position/);
  assert.match(positionNote, /My private yield cannot decrypt it/);
  assert.match(positionNote, /vault owner cannot/);
});
