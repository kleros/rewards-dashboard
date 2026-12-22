import assert from "node:assert/strict";
import test from "node:test";

import { decodeWords, unclaimedMonths } from "../src/utils/stakingClaims";
import { snapshotWeeks } from "../src/utils/stakingSnapshots";

const word = (value: number) => value.toString(16).padStart(64, "0");
const answer = (...items: number[]) => `0x${[32, items.length, ...items].map(word).join("")}`;

test("a snapshot's place in the list is its on-chain week, even next to a bad entry", () => {
  const list = { "1": ["Qm1/snapshot-1.json", 7 as unknown as string, "Qm2/snapshot-2021-03.json"] };
  assert.deepEqual(snapshotWeeks(list, "1"), ["2021-01 & 02", null, "2021-03"]);
  assert.deepEqual(snapshotWeeks(list, "100"), []);
});

test("a contract answer of the wrong size is refused", () => {
  assert.deepEqual(decodeWords(answer(1, 0, 1), 3), [1n, 0n, 1n]);
  assert.throws(() => decodeWords(answer(1, 0), 3));
  assert.throws(() => decodeWords("0x", 1));
});

test("only rewards that exist, are unclaimed and can be claimed count", () => {
  const amounts: Record<string, bigint> = { "2026-01": 5n, "2026-02": 6n, "2026-04": 8n };
  const weeks = ["2026-01", "2026-02", "2026-03", "2026-04"];
  const found = unclaimedMonths(weeks, (label) => amounts[label] ?? 0n, [1n, 0n, 0n, 0n], [9n, 9n, 9n, 0n]);
  // Jan is claimed, Mar has no reward, and Apr's drop is not on-chain yet.
  assert.deepEqual(found, [{ label: "2026-02", amount: 6n }]);
});
