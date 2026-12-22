// Writes src/assets/snapshot-digest.json: the PNK total of every Staking and
// Curate snapshot, by IPFS path. The home page shows each program's totals from
// it instead of downloading every snapshot (Staking's alone are over 60 MB).
//
// A path contains the file's content hash, so an entry can never go stale: a
// corrected snapshot has a new path. The home page downloads any snapshot this
// file lacks, so running this after new months are published keeps that page
// light but is never needed for it to be right.
//
//   yarn digest          rebuild the file from every published snapshot
//   yarn digest --check  rebuild and compare, writing nothing
import { readFileSync, writeFileSync } from "node:fs";

import curateIndex from "../src/assets/curate-rewards-index.json";
import { IPFS_GATEWAY, STAKING_SNAPSHOTS_URL } from "../src/consts/index";
import { fetchAllWithProgress, fetchJson } from "../src/utils/fetchSnapshots";
import { curateSnapshotTotal, ipfsPath, stakingSnapshotTotal } from "../src/utils/snapshotDigest";
import { SnapshotList, snapshotPaths } from "../src/utils/stakingSnapshots";

const FILE = new URL("../src/assets/snapshot-digest.json", import.meta.url);

const list = (await fetchJson(STAKING_SNAPSHOTS_URL)) as SnapshotList;
const items = [
  ...[...snapshotPaths(list, "1"), ...snapshotPaths(list, "100")].map((path) => ({
    url: IPFS_GATEWAY + path,
    progressLabel: path,
    total: stakingSnapshotTotal,
  })),
  ...curateIndex.map((url) => ({ url, progressLabel: url, total: curateSnapshotTotal })),
];

const { results, errors } = await fetchAllWithProgress(items, () => undefined);
if (errors.length > 0) throw new Error(`some snapshots failed to load:\n${errors.join("\n")}`);

const digest: Record<string, string> = {};
for (const { item, data } of results) digest[ipfsPath(item.url)] = item.total(data).toString();
const content = `${JSON.stringify(digest, null, 1)}\n`;

if (process.argv.includes("--check")) {
  if (readFileSync(FILE, "utf8") !== content) throw new Error("snapshot-digest.json is not up to date: run yarn digest");
  console.log(`snapshot-digest.json matches all ${results.length} snapshots`);
} else {
  writeFileSync(FILE, content);
  console.log(`wrote the totals of ${results.length} snapshots`);
}
