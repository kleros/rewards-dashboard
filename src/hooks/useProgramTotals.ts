import curateIndex from "assets/curate-rewards-index.json";
import digestData from "assets/snapshot-digest.json";
import { IPFS_GATEWAY, STAKING_SNAPSHOTS_URL } from "consts/index";
import { fetchAllWithProgress, fetchJson } from "utils/fetchSnapshots";
import { createResource, LoadError, useResource } from "utils/resource";
import { curateSnapshotTotal, ipfsPath, stakingSnapshotTotal } from "utils/snapshotDigest";
import { SnapshotList, snapshotPaths, stakingMonthLabel } from "utils/stakingSnapshots";
import type { MonthlyAmounts } from "utils/timeline";

// What Staking and Curate paid each month, for the home page. The totals come
// from src/assets/snapshot-digest.json (built from the same snapshots, keyed by
// their content hash); a snapshot the digest does not have yet is downloaded.
const digest: Record<string, string> = digestData;

async function monthlyTotals(
  snapshots: { url: string; label: string }[],
  totalOf: (data: unknown) => bigint
): Promise<{ data: MonthlyAmounts; errors: string[] }> {
  const months: MonthlyAmounts = {};
  const add = (label: string, amount: bigint) => (months[label] = (months[label] ?? 0n) + amount);

  const missing = [];
  for (const snapshot of snapshots) {
    const known = digest[ipfsPath(snapshot.url)];
    if (known === undefined) missing.push({ ...snapshot, progressLabel: snapshot.label });
    else add(snapshot.label, BigInt(known));
  }
  const { results, errors } = await fetchAllWithProgress(missing, () => undefined);
  for (const { item, data } of results) add(item.label, totalOf(data));
  if (Object.keys(months).length === 0) throw new LoadError(errors);
  return { data: months, errors };
}

const staking = createResource(async () => {
  const list = (await fetchJson(STAKING_SNAPSHOTS_URL)) as SnapshotList;
  const paths = [...snapshotPaths(list, "1"), ...snapshotPaths(list, "100")];
  return monthlyTotals(
    paths.map((path) => ({ url: IPFS_GATEWAY + path, label: stakingMonthLabel(path) })),
    stakingSnapshotTotal
  );
});

const curate = createResource(() =>
  monthlyTotals(
    curateIndex.map((url) => ({ url, label: url.match(/(\d{4}-\d{2})\.json$/)?.[1] ?? url })),
    curateSnapshotTotal
  )
);

export const useStakingTotals = (enabled = true) => useResource(staking, enabled);
export const useCurateTotals = (enabled = true) => useResource(curate, enabled);
