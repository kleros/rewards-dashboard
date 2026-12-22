import { STAKING_SNAPSHOTS_URL } from "consts/index";
import { fetchJson } from "utils/fetchSnapshots";
import { hexToWei } from "utils/format";

// The very first distribution (snapshot-1.json) covered January and February 2021 combined.
export const COMBINED_LABEL = "2021-01 & 02";

export function stakingMonthLabel(path: string): string {
  const match = path.split("/").pop()?.match(/(\d{4}-\d{2})/);
  return match ? match[1] : COMBINED_LABEL;
}

// Shape of the merkle-drop snapshots published to IPFS by the court.
export interface MerkleSnapshot {
  merkleTree?: { claims?: Record<string, { value?: { hex?: string } }> };
}

export function extractClaims(data: MerkleSnapshot): Record<string, bigint> {
  const claims: Record<string, bigint> = {};
  for (const [addr, info] of Object.entries(data?.merkleTree?.claims ?? {})) {
    const amount = hexToWei(info?.value?.hex);
    if (amount > 0n) claims[addr] = amount;
  }
  return claims;
}

// court.kleros.io/snapshots.json: snapshot paths by chain ID.
export type SnapshotList = { [chainId: string]: string[] };

// The list is small, so a server that takes this long isn't going to answer.
export const fetchSnapshotList = async (): Promise<SnapshotList> =>
  (await fetchJson(STAKING_SNAPSHOTS_URL, 2, 10_000)) as SnapshotList;

export const snapshotPaths = (list: SnapshotList, chain: string): string[] =>
  Array.isArray(list?.[chain]) ? list[chain].filter((path): path is string => typeof path === "string") : [];

// The month of each snapshot by its place in the list, which is what the claim
// contract goes by. Null keeps the place of an entry that can't be read.
export const snapshotWeeks = (list: SnapshotList, chain: string): (string | null)[] =>
  Array.isArray(list?.[chain])
    ? list[chain].map((path: unknown) => (typeof path === "string" ? stakingMonthLabel(path) : null))
    : [];
