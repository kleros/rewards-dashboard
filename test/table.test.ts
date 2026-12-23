import assert from "node:assert/strict";
import test from "node:test";

import { wholeColumnWidth } from "../src/utils/table.ts";

test("a phone shows whole columns: as many as fit, sharing the space", () => {
  assert.equal(wholeColumnWidth(270, [117, 83, 117]), 135); // two fit
  assert.equal(wholeColumnWidth(400, [117, 83, 117]), 400 / 3); // three fit
  assert.equal(wholeColumnWidth(234, [117, 117]), 117); // exactly
});

test("columns keep their own width when two don't fit side by side", () => {
  assert.equal(wholeColumnWidth(200, [117, 83]), null);
  assert.equal(wholeColumnWidth(200, []), null);
});
