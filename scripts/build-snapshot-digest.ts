// Writes two files from every published Staking and Curate snapshot, so that the
// app doesn't have to download them all (Staking's alone are over 60 MB):
//
//   src/assets/snapshot-digest.json  the PNK total of each snapshot, by IPFS
//                                    path, for the home page
//   src/assets/paid-wallets.json     the wallets each program ever paid, for
//                                    finding a wallet by part of its address
//
// A path contains the file's content hash, so an entry can never go stale: a
// corrected snapshot has a new path. The app downloads any snapshot these files
// lack, so running this after new months are published keeps it light but is
// never needed for it to be right.
//
//   yarn digest          rebuild the files from every published snapshot
//   yarn digest --check  rebuild and compare, writing nothing
import { readFileSync, writeFileSync } from "node:fs";

import curateIndex from "../src/assets/curate-rewards-index.json";
import { IPFS_GATEWAY, STAKING_SNAPSHOTS_URL } from "../src/consts/index";
import { fetchAllWithProgress, fetchJson } from "../src/utils/fetchSnapshots";
import {
  curateSnapshotTotal,
  curateSnapshotWallets,
  ipfsPath,
  stakingSnapshotTotal,
  stakingSnapshotWallets,
} from "../src/utils/snapshotDigest";
import { SnapshotList, snapshotPaths } from "../src/utils/stakingSnapshots";


const list = (await fetchJson(STAKING_SNAPSHOTS_URL)) as SnapshotList;
const items = [
  ...[...snapshotPaths(list, "1"), ...snapshotPaths(list, "100")].map((path) => ({
    url: IPFS_GATEWAY + path,
    progressLabel: path,
    program: "staking" as const,
    total: stakingSnapshotTotal,
    wallets: stakingSnapshotWallets,
  })),
  ...curateIndex.map((url) => ({
    url,
    progressLabel: url,
    program: "curate" as const,
    total: curateSnapshotTotal,
    wallets: curateSnapshotWallets,
  })),
];

const { results, errors } = await fetchAllWithProgress(items, () => undefined);
if (errors.length > 0) throw new Error(`some snapshots failed to load:\n${errors.join("\n")}`);

const digest: Record<string, string> = {};
const paid = { staking: new Set<string>(), curate: new Set<string>() };
for (const { item, data } of results) {
  digest[ipfsPath(item.url)] = item.total(data).toString();
  for (const wallet of item.wallets(data)) paid[item.program].add(wallet);
}
const files = {
  "snapshot-digest.json": digest,
  "paid-wallets.json": { staking: [...paid.staking].sort(), curate: [...paid.curate].sort() },
};

for (const [name, content] of Object.entries(files)) {
  const file = new URL(`../src/assets/${name}`, import.meta.url);
  const text = `${JSON.stringify(content, null, 1)}\n`;
  if (!process.argv.includes("--check")) writeFileSync(file, text);
  else if (readFileSync(file, "utf8") !== text) throw new Error(`${name} is not up to date: run yarn digest`);
}
console.log(
  `${process.argv.includes("--check") ? "both files match" : "wrote both files from"} ${results.length} snapshots ` +
    `(${paid.staking.size} staking wallets, ${paid.curate.size} curate wallets)`
);
