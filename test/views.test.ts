import assert from "node:assert/strict";
import test from "node:test";

import type { CurateData } from "../src/hooks/useCurateRewards.ts";
import { scopeFrom } from "../src/hooks/useScope.ts";
import type { StakingData } from "../src/hooks/useStakingRewards.ts";
import { fetchAllWithProgress } from "../src/utils/fetchSnapshots.ts";
import { curateSnapshotTotal, ipfsPath, stakingSnapshotTotal } from "../src/utils/snapshotDigest.ts";
import { matchesSearch, totalSecond } from "../src/utils/table.ts";
import { fillMonths, mergeTimelines } from "../src/utils/timeline.ts";
import { curateWallet, monthlyAmounts, stakingWallet, walletCsv } from "../src/utils/wallet.ts";

const PNK = 10n ** 18n;
const A = "0x5bE1580bbdff10b11cccd85ab4a9a455655dfde2";
const B = "0x12C8585b54220fb7b59599b51f76cac4e12f55fe";

test("months without rewards show as gaps, and the combined 2021 bucket covers two months", () => {
  assert.deepEqual(fillMonths(["2021-04", "2021-01 & 02"]), ["2021-01 & 02", "2021-03", "2021-04"]);
  assert.deepEqual(fillMonths(["2023-02", "2022-11", "2023-02"]), ["2022-11", "2022-12", "2023-01", "2023-02"]);
  assert.deepEqual(fillMonths([]), []);
});

test("programs share one time axis, with zero where a program paid nothing", () => {
  assert.deepEqual(mergeTimelines([{ "2026-01": 5n }, { "2026-03": 7n }]), [
    { label: "2026-01", amounts: [5n, 0n] },
    { label: "2026-02", amounts: [0n, 0n] },
    { label: "2026-03", amounts: [0n, 7n] },
  ]);
});

test("a view comes from the URL, and a month without data falls back to all months", () => {
  const scope = (query: string, months: string[] | null = ["2026-11"]) => scopeFrom(new URLSearchParams(query), months);
  assert.deepEqual(scope(""), { view: "months" });
  assert.deepEqual(scope("view=recipients"), { view: "recipients" });
  assert.deepEqual(scope("month=2026-11"), { view: "month", month: "2026-11" });
  assert.deepEqual(scope("month=1999-01"), { view: "months" });
  assert.deepEqual(scope("month=1999-01", null), { view: "month", month: "1999-01" }); // still loading
});

test("the total column moves next to the first on a phone", () => {
  assert.deepEqual(totalSecond(["who", "a", "b", "total"]), ["who", "total", "a", "b"]);
  assert.deepEqual(totalSecond(["who", "total"]), ["who", "total"]);
});

test("a search matches every word, in any case and order", () => {
  assert.equal(matchesSearch(" 2026 nov ", "Nov 2026"), true);
  assert.equal(matchesSearch("nov 2025", "Nov 2026"), false);
  assert.equal(matchesSearch("", "anything"), true);
});

test("snapshots are keyed by content hash and totalled exactly", () => {
  assert.equal(ipfsPath("https://cdn.kleros.link/ipfs/Qm123/curate-rewards-2026-11.json"), "Qm123/curate-rewards-2026-11.json");
  assert.equal(curateSnapshotTotal({ totals: { total: (3n * PNK + 1n).toString() } }), 3n * PNK + 1n);
  const claims = { [A]: { value: { type: "BigNumber", hex: "0x10" } }, [B]: { value: { type: "BigNumber", hex: "0x01" } } };
  assert.equal(stakingSnapshotTotal({ merkleTree: { claims } }), 17n);
});

test("downloads run in parallel but come back in order, failures listed apart", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const n = Number(url);
    await new Promise((resolve) => setTimeout(resolve, 30 - n));
    return n === 7 ? new Response("", { status: 404 }) : Response.json(n);
  });
  const progress: number[] = [];
  const items = Array.from({ length: 25 }, (_, n) => ({ url: String(n), progressLabel: `file ${n}` }));
  const { results, errors } = await fetchAllWithProgress(items, ({ done }) => progress.push(done), { retries: 1 });
  assert.deepEqual(results.map(({ data }) => data), items.map((_, n) => n).filter((n) => n !== 7));
  assert.deepEqual(errors, ["file 7: HTTP 404"]);
  assert.deepEqual(progress, Array.from({ length: 26 }, (_, n) => n));
});

test("a wallet's staking rewards are split by chain and ranked, whatever the address case", () => {
  const data = {
    months: ["2026-11", "2026-10"],
    monthData: {
      "2026-11": { mainnet: { [A]: 5n * PNK, [B]: 9n * PNK }, gnosis: { [A]: PNK + 1n } },
      "2026-10": { mainnet: { [B]: 1n * PNK }, gnosis: {} },
    },
    grandTotals: { [A]: { mainnet: 5n * PNK, gnosis: PNK + 1n }, [B]: { mainnet: 10n * PNK, gnosis: 0n } },
  } as unknown as StakingData;
  const wallet = stakingWallet(data, A.toLowerCase());
  assert.ok(wallet);
  assert.deepEqual([wallet.total, wallet.rank, wallet.outOf], [6n * PNK + 1n, 2, 2]);
  assert.deepEqual(monthlyAmounts(wallet), { "2026-11": 6n * PNK + 1n });
  assert.equal(stakingWallet(data, "0x0000000000000000000000000000000000000001"), null);
  assert.deepEqual(walletCsv([wallet], { staking: "Staking", curate: "Curate", poh: "PoH" }).slice(1), [
    ["Staking", "2026-11", "Staking", "Ethereum Mainnet", "", "", "", "5"],
    ["Staking", "2026-11", "Staking", "Gnosis", "", "", "", "1.000000000000000001"],
  ]);
});

test("a Curate amount published without a breakdown says so", () => {
  const data = {
    periods: [
      {
        label: "2025-10",
        snapshot: {
          recipients: {
            [A]: {
              submissions: [{ registry: "domains", tagAddress: B, chainName: "Gnosis", amount: PNK.toString() }],
              atq: [{ registry: "atq", amount: (2n * PNK).toString() }],
            },
          },
        },
      },
    ],
    grandTotals: { [A]: { total: 3n * PNK } },
  } as unknown as CurateData;
  const lines = curateWallet(data, A.toLowerCase())?.months[0].lines;
  assert.equal(lines?.length, 2);
  assert.deepEqual([lines?.[0].kind, lines?.[0].source, lines?.[0].address], ["Submission", "Domains", B]);
  assert.match(lines?.[1].note ?? "", /no itemized breakdown was published/);
});
