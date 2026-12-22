import { useMemo } from "react";

import curateIndex from "assets/curate-rewards-index.json";
import digest from "assets/snapshot-digest.json";
import { IPFS_GATEWAY } from "consts/index";
import { PAID_PROGRAMS, PaidProgramId } from "consts/programs";
import { usePohRewards } from "hooks/usePohRewards";
import { fetchAllWithProgress } from "utils/fetchSnapshots";
import { createResource, useResource } from "utils/resource";
import { curateSnapshotWallets, ipfsPath, stakingSnapshotWallets } from "utils/snapshotDigest";
import { fetchSnapshotList, snapshotPaths } from "utils/stakingSnapshots";

// A wallet page waits for this list, so nothing in it may take forever: without
// a complete list the page reads the snapshots instead.
//
// The wallets Staking and Curate ever paid, without downloading every snapshot:
// the list comes from src/assets/paid-wallets.json, plus the wallets of any
// snapshot published since that file was built (see scripts/build-snapshot-digest.ts).
const snapshotWallets = createResource(async () => {
  const { default: known } = await import("assets/paid-wallets.json");
  const wallets = { staking: new Set(known.staking), curate: new Set(known.curate) };
  const errors: string[] = [];

  let stakingUrls: string[] = [];
  try {
    const list = await fetchSnapshotList();
    stakingUrls = [...snapshotPaths(list, "1"), ...snapshotPaths(list, "100")].map((path) => IPFS_GATEWAY + path);
  } catch (error) {
    errors.push(`snapshot list: ${error instanceof Error ? error.message : "unknown error"}`);
  }
  const missing = [
    ...stakingUrls.map((url) => ({ url, program: "staking" as const, walletsOf: stakingSnapshotWallets })),
    ...curateIndex.map((url) => ({ url, program: "curate" as const, walletsOf: curateSnapshotWallets })),
  ]
    .filter(({ url }) => !(ipfsPath(url) in digest))
    .map((item) => ({ ...item, progressLabel: ipfsPath(item.url) }));
  const fetched = await fetchAllWithProgress(missing, () => undefined, { retries: 2, timeoutMs: 20_000 });
  for (const { item, data } of fetched.results) {
    for (const wallet of item.walletsOf(data)) wallets[item.program].add(wallet);
  }
  return { data: wallets, errors: [...errors, ...fetched.errors] };
});

export const useSnapshotWallets = () => useResource(snapshotWallets);

export interface PaidWallet {
  address: string;
  programs: PaidProgramId[];
}

// Every wallet the three programs paid, and which of them did. Nothing loads
// until it is first needed.
export function usePaidWallets(enabled: boolean) {
  const snapshots = useResource(snapshotWallets, enabled);
  const poh = usePohRewards(enabled);

  const wallets = useMemo<PaidWallet[]>(() => {
    const paid: Record<PaidProgramId, Set<string>> = {
      staking: snapshots.data?.staking ?? new Set(),
      curate: snapshots.data?.curate ?? new Set(),
      poh: new Set(poh.data?.rewards.map((reward) => reward.address)),
    };
    return [...new Set(PAID_PROGRAMS.flatMap((id) => [...paid[id]]))]
      .sort()
      .map((address) => ({ address, programs: PAID_PROGRAMS.filter((id) => paid[id].has(address)) }));
  }, [snapshots.data, poh.data]);

  return {
    wallets,
    loading: snapshots.phase === "fetching" || poh.phase === "fetching",
    // Programs whose wallets may not all be here.
    incomplete: [
      ...(snapshots.phase === "error" || snapshots.errors.length > 0 ? (["staking", "curate"] as const) : []),
      ...(poh.phase === "error" || poh.errors.length > 0 ? (["poh"] as const) : []),
    ],
  };
}
