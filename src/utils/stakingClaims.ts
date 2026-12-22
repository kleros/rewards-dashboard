import type { StakingChain, StakingData } from "hooks/useStakingRewards";
import { ethCall } from "utils/rpc";

// Staking rewards are not sent to jurors: each month is a merkle drop that they
// claim from a MerkleRedeem contract, which knows what was claimed. A snapshot's
// place in court.kleros.io/snapshots.json is its "week" in that contract.
// Source: kleros/pnk-merkle-drop, contracts/src/MerkleRedeem.sol.
const CLAIM_STATUS = "0x47fb23c1"; // claimStatus(address,uint256,uint256) returns (bool[])
const MERKLE_ROOTS = "0x39436b00"; // merkleRoots(uint256,uint256) returns (bytes32[])

const word = (value: bigint): string => value.toString(16).padStart(64, "0");

// The items of an ABI-encoded array of 32-byte values: offset, length, items.
export function decodeWords(result: string, length: number): bigint[] {
  const words = (result.slice(2).match(/.{64}/g) ?? []).map((hex) => BigInt(`0x${hex}`));
  if (words.length !== length + 2 || words[1] !== BigInt(length)) throw new Error("unexpected contract answer");
  return words.slice(2);
}

export interface Unclaimed {
  label: string; // the month
  amount: bigint;
}

// The months a wallet can still claim, from the contract's answers by week. A
// week without a root is published but can't be claimed yet.
export function unclaimedMonths(
  weeks: (string | null)[],
  amountOf: (label: string) => bigint,
  claimed: bigint[],
  roots: bigint[]
): Unclaimed[] {
  return weeks
    .map((label, week) => ({ label: label ?? "", amount: label === null ? 0n : amountOf(label), week }))
    .filter(({ amount, week }) => amount > 0n && claimed[week] === 0n && roots[week] !== 0n)
    .map(({ label, amount }) => ({ label, amount }));
}

export async function fetchUnclaimed(
  data: StakingData,
  chain: StakingChain,
  { contract, rpcUrls }: { contract: string; rpcUrls: string[] },
  wallet: string
): Promise<Unclaimed[]> {
  const weeks = data.weeks[chain];
  const key = Object.keys(data.grandTotals).find((address) => address.toLowerCase() === wallet);
  if (key === undefined || weeks.length === 0 || data.grandTotals[key][chain] === 0n) return [];
  const range = word(0n) + word(BigInt(weeks.length - 1));
  const [claimed, roots] = await Promise.all([
    ethCall(rpcUrls, contract, CLAIM_STATUS + word(BigInt(wallet)) + range),
    ethCall(rpcUrls, contract, MERKLE_ROOTS + range),
  ]);
  return unclaimedMonths(
    weeks,
    (label) => data.monthData[label]?.[chain][key] ?? 0n,
    decodeWords(claimed, weeks.length),
    decodeWords(roots, weeks.length)
  );
}
