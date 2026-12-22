import { monthsInLabel } from "utils/format";

// Months on a shared time axis. Labels are "YYYY-MM", plus Staking's combined
// "2021-01 & 02" bucket, which takes one place and covers two months.

function monthIndex(label: string): number | null {
  const match = label.match(/^(\d{4})-(\d{2})/);
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : null;
}

const labelAt = (index: number): string =>
  `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;

// The labels in time order with every calendar month between the first and the
// last present, so a month without rewards shows as a gap and not as if the
// months around it were neighbors.
export function fillMonths(labels: string[]): string[] {
  const known = [...new Set(labels)]
    .map((label) => ({ label, index: monthIndex(label) }))
    .filter((month): month is { label: string; index: number } => month.index !== null)
    .sort((a, b) => a.index - b.index);
  const filled: string[] = [];
  let next: number | null = null;
  for (const { label, index } of known) {
    for (let missing = next ?? index; missing < index; missing++) filled.push(labelAt(missing));
    filled.push(label);
    next = Math.max(next ?? 0, index + monthsInLabel(label));
  }
  return filled;
}

export type MonthlyAmounts = Record<string, bigint>; // wei by month label

export interface TimelinePoint {
  label: string;
  amounts: bigint[]; // one per series, in the order given
}

export function mergeTimelines(series: MonthlyAmounts[]): TimelinePoint[] {
  return fillMonths(series.flatMap((amounts) => Object.keys(amounts))).map((label) => ({
    label,
    amounts: series.map((amounts) => amounts[label] ?? 0n),
  }));
}
