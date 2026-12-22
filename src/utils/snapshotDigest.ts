import type { CurateSnapshot } from "hooks/useCurateRewards";
import { toWei } from "utils/format";
import { extractClaims, MerkleSnapshot } from "utils/stakingSnapshots";

// "<cid>/<file>.json" from a gateway URL: the key of a snapshot in the digest.
export const ipfsPath = (url: string): string => url.split("/ipfs/")[1] ?? url;

export const stakingSnapshotTotal = (data: unknown): bigint =>
  Object.values(extractClaims(data as MerkleSnapshot)).reduce((sum, amount) => sum + amount, 0n);

export const curateSnapshotTotal = (data: unknown): bigint => toWei((data as CurateSnapshot)?.totals?.total);

// The wallets a snapshot paid, in lowercase.
export const stakingSnapshotWallets = (data: unknown): string[] =>
  Object.keys(extractClaims(data as MerkleSnapshot)).map((address) => address.toLowerCase());

export const curateSnapshotWallets = (data: unknown): string[] =>
  Object.entries((data as CurateSnapshot)?.recipients ?? {})
    .filter(([, { submissions, removals, atq }]) => [submissions, removals, atq].some((lines) => lines?.length))
    .map(([address]) => address.toLowerCase());
