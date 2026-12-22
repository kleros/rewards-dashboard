import { IPFS_GATEWAY, STAKING_SNAPSHOTS_URL } from "consts/index";
import { fetchAllWithProgress, fetchJson } from "utils/fetchSnapshots";
import { createResource, LoadError, useResource } from "utils/resource";
import { COMBINED_LABEL, extractClaims, MerkleSnapshot, SnapshotList, snapshotPaths, snapshotWeeks, stakingMonthLabel } from "utils/stakingSnapshots";

export type StakingChain = "mainnet" | "gnosis";

export interface StakingMonthBucket {
  mainnet: Record<string, bigint>;
  gnosis: Record<string, bigint>;
}

export interface StakingData {
  months: string[]; // newest first, combined "2021-01 & 02" bucket last
  monthData: Record<string, StakingMonthBucket>;
  grandTotals: Record<string, { mainnet: bigint; gnosis: bigint }>;
  weeks: Record<StakingChain, (string | null)[]>; // the month of each on-chain "week"
  missing: string[]; // months with a snapshot that did not load
}

export function compareMonths(a: string, b: string): number {
  if (a === COMBINED_LABEL) return 1;
  if (b === COMBINED_LABEL) return -1;
  return b.localeCompare(a);
}

const resource = createResource<StakingData>(async (report) => {
  // The live list published by Kleros Court; new months appear without a redeploy.
  // The response is remote input: keep only string paths and fail into the
  // error state (with Retry) on anything unusable.
  let mainnetPaths: string[];
  let gnosisPaths: string[];
  let weeks: StakingData["weeks"];
  try {
    const list = (await fetchJson(STAKING_SNAPSHOTS_URL)) as SnapshotList;
    mainnetPaths = snapshotPaths(list, "1");
    gnosisPaths = snapshotPaths(list, "100");
    weeks = { mainnet: snapshotWeeks(list, "1"), gnosis: snapshotWeeks(list, "100") };
    if (mainnetPaths.length + gnosisPaths.length === 0) {
      throw new Error("snapshots.json contained no snapshots");
    }
  } catch (err) {
    throw new LoadError([`snapshot list: ${err instanceof Error ? err.message : "unknown error"}`]);
  }
  const items = [
    ...mainnetPaths.map((path) => ({
      url: IPFS_GATEWAY + path,
      label: stakingMonthLabel(path),
      chain: "mainnet" as StakingChain,
      progressLabel: `Mainnet ${stakingMonthLabel(path)}`,
    })),
    ...gnosisPaths.map((path) => ({
      url: IPFS_GATEWAY + path,
      label: stakingMonthLabel(path),
      chain: "gnosis" as StakingChain,
      progressLabel: `Gnosis ${stakingMonthLabel(path)}`,
    })),
  ];

  const { results, errors, failed } = await fetchAllWithProgress(items, report);
  if (results.length === 0) throw new LoadError(errors);

  const monthData: Record<string, StakingMonthBucket> = {};
  const grandTotals: Record<string, { mainnet: bigint; gnosis: bigint }> = {};

  for (const { item, data: snapshot } of results) {
    const claims = extractClaims(snapshot as MerkleSnapshot);
    if (!monthData[item.label]) monthData[item.label] = { mainnet: {}, gnosis: {} };
    const bucket = monthData[item.label][item.chain];
    for (const [addr, amount] of Object.entries(claims)) {
      bucket[addr] = (bucket[addr] ?? 0n) + amount;
      if (!grandTotals[addr]) grandTotals[addr] = { mainnet: 0n, gnosis: 0n };
      grandTotals[addr][item.chain] += amount;
    }
  }

  const missing = [...new Set(failed.map((item) => item.label))].sort();
  return { data: { months: Object.keys(monthData).sort(compareMonths), monthData, grandTotals, weeks, missing }, errors };
});

export const useStakingRewards = (enabled = true) => useResource(resource, enabled);
