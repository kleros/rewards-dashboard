import type { PaidProgramId } from "consts/programs";
import type { CurateData, RewardLine } from "hooks/useCurateRewards";
import type { StakingData } from "hooks/useStakingRewards";
import { atqKind } from "utils/curateAtq";
import { toWei } from "utils/format";
import type { PohData } from "utils/pohRewards";
import type { MonthlyAmounts } from "utils/timeline";

// What one wallet was paid by each program, line by line.

export interface WalletLine {
  kind: string; // "Submission", "Airdrop", …
  amount: bigint;
  source?: string; // the registry, or the chain it was paid on
  chainName?: string; // the chain of the tagged address
  address?: string; // the tagged address (Curate) or humanity ID (PoH)
  note?: string; // why there is no detail, or when it was paid
  txHash?: string; // on Gnosis
}

export interface WalletMonth {
  label: string;
  total: bigint;
  lines: WalletLine[];
}

export interface WalletProgram {
  program: PaidProgramId;
  total: bigint;
  months: WalletMonth[]; // newest first
  // Place among everyone the program paid, by all-time total (ties share the
  // better place). Not given for PoH, where nearly everyone was paid the same.
  rank?: number;
  outOf: number;
}

const rankOf = (total: bigint, totals: bigint[]): number => 1 + totals.filter((other) => other > total).length;

const sum = (lines: WalletLine[]): bigint => lines.reduce((total, line) => total + line.amount, 0n);

const monthsOf = (labels: string[], linesIn: (label: string) => WalletLine[]): WalletMonth[] =>
  labels
    .map((label) => {
      const lines = linesIn(label);
      return { label, total: sum(lines), lines };
    })
    .filter((month) => month.lines.length > 0);

function result(program: PaidProgramId, months: WalletMonth[], totals: bigint[], ranked: boolean): WalletProgram | null {
  if (months.length === 0) return null;
  const total = months.reduce((all, month) => all + month.total, 0n);
  return { program, total, months, rank: ranked ? rankOf(total, totals) : undefined, outOf: totals.length };
}

export function stakingWallet(data: StakingData, wallet: string): WalletProgram | null {
  // The court's snapshots key addresses in checksum case.
  const key = Object.keys(data.grandTotals).find((address) => address.toLowerCase() === wallet);
  if (key === undefined) return null;
  const months = monthsOf(data.months, (label) => {
    const { mainnet, gnosis } = data.monthData[label];
    return [
      { kind: "Staking", source: "Ethereum Mainnet", amount: mainnet[key] ?? 0n },
      { kind: "Staking", source: "Gnosis", amount: gnosis[key] ?? 0n },
    ].filter((line) => line.amount > 0n);
  });
  return result("staking", months, Object.values(data.grandTotals).map((t) => t.mainnet + t.gnosis), true);
}

const REGISTRIES: Record<string, string> = {
  addressTags: "Address Tags",
  tokens: "Kleros Tokens",
  domains: "Domains",
  atq: "ATQ",
};

type CurateKind = "submissions" | "removals" | "atq";

function curateLine(kind: CurateKind, line: RewardLine): WalletLine {
  const atq = kind === "atq" ? atqKind(line) : null;
  const name =
    kind === "submissions"
      ? "Submission"
      : kind === "removals"
        ? "Removal"
        : atq === "submission"
          ? "ATQ submission"
          : atq === "removal"
            ? "ATQ removal"
            : "ATQ";
  const amount = toWei(line.amount);
  // Aggregate lump line: no per-item breakdown exists (whole months with
  // unrecoverable tracking records, and old-style ATQ payments with one lump
  // per provider), so say so instead of leaving cells empty.
  if ((!line.registry || line.registry === "atq") && !line.tagAddress) {
    const which = kind === "atq" && atq === null ? " for ATQ submissions, removals or both (not published which)" : "";
    return { kind: name, amount, note: `One amount for the month${which}: no itemized breakdown was published` };
  }
  // ATQ lines carry the module's Curate status ("registered"/"removed") in the
  // chainName slot. It is not a chain, so it isn't shown as one.
  const chain = line.chainName ?? line.chain ?? "";
  return {
    kind: name,
    amount,
    source: REGISTRIES[line.registry ?? ""] ?? line.registry,
    chainName: chain === "registered" || chain === "removed" ? undefined : chain,
    address: line.tagAddress,
  };
}

export function curateWallet(data: CurateData, wallet: string): WalletProgram | null {
  const snapshots = new Map(data.periods.map((period) => [period.label, period.snapshot]));
  const months = monthsOf([...snapshots.keys()], (label) =>
    Object.entries(snapshots.get(label)?.recipients ?? {})
      .filter(([address]) => address.toLowerCase() === wallet)
      .flatMap(([, recipient]) =>
        (["submissions", "removals", "atq"] as const).flatMap((kind) =>
          (recipient[kind] ?? []).map((line) => curateLine(kind, line))
        )
      )
  );
  return result("curate", months, Object.values(data.grandTotals).map((t) => t.total), true);
}

const day = (iso: string): string => iso.slice(0, 10);

export function pohWallet(data: PohData, wallet: string): WalletProgram | null {
  const months = monthsOf(
    data.months.map((month) => month.label),
    (label) =>
      (data.months.find((month) => month.label === label)?.rewards ?? [])
        .filter((reward) => reward.address === wallet)
        .sort((a, b) => a.paidAt.localeCompare(b.paidAt))
        .map((reward) => ({
          kind: reward.kind === "airdrop" ? "Airdrop" : "Stake bonus",
          source: "Gnosis",
          amount: reward.amount,
          address: reward.humanityId,
          // A bonus sits in the month it was earned, so say when it was paid.
          note:
            reward.kind === "airdrop"
              ? `Claimed ${day(reward.paidAt)}`
              : `Paid ${day(reward.paidAt)}, for staking until ${reward.windowEnd}`,
          txHash: reward.txHash,
        }))
  );
  const wallets = new Map<string, bigint>();
  for (const reward of data.rewards) wallets.set(reward.address, (wallets.get(reward.address) ?? 0n) + reward.amount);
  return result("poh", months, [...wallets.values()], false);
}

export const monthlyAmounts = (program: WalletProgram | null): MonthlyAmounts =>
  Object.fromEntries((program?.months ?? []).map((month) => [month.label, month.total]));

// Every decimal, so the lines of an export add up to the wallet's total.
function exactPnk(wei: bigint): string {
  const digits = wei.toString().padStart(19, "0");
  return `${digits.slice(0, -18)}.${digits.slice(-18)}`.replace(/\.?0+$/, "");
}

export function walletCsv(programs: WalletProgram[], names: Record<PaidProgramId, string>): string[][] {
  return [
    ["Program", "Month", "Type", "Registry or chain", "Tagged address or humanity ID", "Note", "Transaction", "Amount (PNK)"],
    ...programs.flatMap((program) =>
      program.months.flatMap((month) =>
        month.lines.map((line) => [
          names[program.program],
          month.label,
          line.kind,
          [line.source, line.chainName].filter(Boolean).join(" / "),
          line.address ?? "",
          line.note ?? "",
          line.txHash ?? "",
          exactPnk(line.amount),
        ])
      )
    ),
  ];
}
