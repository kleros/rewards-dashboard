import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { scopeFrom } from "../src/hooks/useScope";
import { coversMonth, isRunningMonth, listMonths, monthSearchText, parseMonth } from "../src/utils/format";
import { createResource } from "../src/utils/resource";
import { matchWallets } from "../src/utils/walletMatch";

const wallet = (digits: string) => ({ address: `0x${digits.padEnd(40, "0")}` });
const starts = wallet("5512ab");
const inside = wallet("ab5512cd5512");
const ends = { address: `0x${"1".repeat(36)}5512` };
const other = wallet("77");
const all = [inside, other, ends, starts];
const found = (query: string) => matchWallets(query, all)?.map(({ wallet: { address } }) => address);

test("a wallet is found by any part of its address, best matches first", () => {
  assert.deepEqual(found("0x5512"), [starts, ends, inside].map((w) => w.address));
  assert.deepEqual(found("5512"), found(" 0X5512 "));
  assert.deepEqual(found("0x7777"), []);
});

test("every match is returned, however many there are", () => {
  const many = Array.from({ length: 5000 }, (_, i) => wallet(i.toString(16).padStart(6, "0") + "beef"));
  assert.equal(matchWallets("beef", many)?.length, 5000);
  assert.equal(matchWallets("0x", many)?.length, 5000);
});

test("the matching parts are marked, repeats included", () => {
  const marks = matchWallets("5512", [inside])?.[0].marks;
  assert.deepEqual(marks, [[4, 8], [10, 14]]);
});

test("the shortened form shown in tables finds its wallet", () => {
  assert.deepEqual(found("0x5512…0000"), [starts.address]);
  assert.deepEqual(found("0x1111...5512"), [ends.address]);
});

test("text that can't be part of an address is not a wallet search", () => {
  assert.equal(matchWallets("staking", all), null);
  assert.equal(matchWallets("", all), null);
});

test("months are found by number, short name and full name", () => {
  for (const query of ["2025-10", "oct 2025", "October 2025", "2025/10"]) assert.equal(parseMonth(query), "2025-10");
  for (const query of ["2025-13", "octopus 2025", "2025", "abc"]) assert.equal(parseMonth(query), null);
  assert.match(monthSearchText("2025-10"), /October/);
  assert.match(monthSearchText("2021-01 & 02"), /February/);
});

test("a combined distribution answers for both of its months", () => {
  assert.ok(coversMonth("2021-01 & 02", "2021-02"));
  assert.ok(!coversMonth("2021-01 & 02", "2021-03"));
  assert.deepEqual(scopeFrom(new URLSearchParams("month=2021-02"), ["2021-01 & 02"]), {
    view: "month",
    month: "2021-01 & 02",
  });
});

test("a month is running until it is over, in UTC", () => {
  assert.ok(isRunningMonth("2026-12", Date.UTC(2026, 11, 31, 23, 59)));
  assert.ok(!isRunningMonth("2026-12", Date.UTC(2027, 0, 1)));
});

test("notices name the months, and cut a long list short", () => {
  assert.equal(listMonths(["2025-03"]), "Mar 2025");
  assert.equal(listMonths(["2025-03", "2025-04"]), "Mar 2025 and Apr 2025");
  assert.equal(
    listMonths(["2025-01", "2025-02", "2025-03", "2025-04", "2025-05"]),
    "Jan 2025, Feb 2025, Mar 2025 and 2 more months"
  );
});

test("the list of paid wallets holds lowercase addresses, each once", () => {
  const lists = JSON.parse(readFileSync("src/assets/paid-wallets.json", "utf8")) as Record<string, string[]>;
  for (const list of Object.values(lists)) {
    assert.ok(list.length > 0 && list.every((address) => /^0x[0-9a-f]{40}$/.test(address)));
    assert.equal(new Set(list).size, list.length);
  }
});

test("a failed refresh keeps the data that is already there", async () => {
  let time = 0;
  let loads = 0;
  const phases: string[] = [];
  const resource = createResource(
    async () => {
      if (++loads > 1) throw new Error("offline");
      return { data: "first" };
    },
    { maxAgeMs: 10, now: () => time }
  );
  resource.ensure();
  await new Promise((resolve) => setTimeout(resolve));
  resource.subscribe(() => phases.push(resource.get().phase));
  time = 100;
  resource.ensure();
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(loads, 2);
  assert.equal(resource.get().data, "first");
  assert.ok(phases.every((phase) => phase === "done"));
});
