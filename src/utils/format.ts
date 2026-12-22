import { WEI } from "consts/index";

// "1234567.89" style PNK amount from a wei bigint (truncated to 2 decimals).
export function formatPNK(wei: bigint): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = abs / WEI;
  const frac = ((abs % WEI) * 100n) / WEI;
  return `${negative ? "-" : ""}${whole.toLocaleString("en-US")}.${frac.toString().padStart(2, "0")}`;
}

// "1,234,568" style PNK amount from a wei bigint, rounded to whole PNK — for
// the narrative overview figures, where decimals are noise.
export function formatPNKWhole(wei: bigint): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const rounded = (abs + WEI / 2n) / WEI;
  return `${negative ? "-" : ""}${rounded.toLocaleString("en-US")}`;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-06" -> "Jun 2026"; the combined "2021-01 & 02" bucket -> "Jan & Feb 2021".
export function formatMonthLabel(label: string): string {
  const combined = label.match(/^(\d{4})-(\d{2}) & (\d{2})$/);
  if (combined) {
    return `${MONTH_NAMES[Number(combined[2]) - 1]} & ${MONTH_NAMES[Number(combined[3]) - 1]} ${combined[1]}`;
  }
  const match = label.match(/^(\d{4})-(\d{2})$/);
  if (!match) return label;
  return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
}

// The month a stretch of time starts in: "Jan 2021" for the combined bucket too.
export const formatStart = (label: string): string => formatMonthLabel(label.replace(/ & \d{2}$/, ""));

const FULL_MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// What a month can be searched by: "2025-10", "Oct 2025" and "October 2025".
export function monthSearchText(label: string): string {
  const [year, ...months] = label.match(/\d+/g) ?? [];
  return [label, formatMonthLabel(label), ...months.map((month) => FULL_MONTH_NAMES[Number(month) - 1]), year].join(" ");
}

// The month a search names ("oct 2025", "October 2025", "2025-10"), as "2025-10".
export function parseMonth(query: string): string | null {
  const text = query.trim().toLowerCase();
  const digits = text.match(/^(\d{4})[-/ ](\d{1,2})$/);
  const words = text.match(/^([a-z]{3,9})\.? +(\d{4})$/);
  const month = digits
    ? Number(digits[2])
    : words
      ? FULL_MONTH_NAMES.findIndex((name) => name.toLowerCase().startsWith(words[1])) + 1
      : 0;
  if (month < 1 || month > 12) return null;
  return `${(digits ?? words)?.[digits ? 1 : 2]}-${String(month).padStart(2, "0")}`;
}

// Whether a label covers a month: itself, or a combined bucket it is part of.
export const coversMonth = (label: string, month: string): boolean =>
  label === month || (monthsInLabel(label) > 1 && label.startsWith(month.slice(0, 5)) && label.slice(5).includes(month.slice(5)));

// Whether a month is still running (UTC, like the snapshots), so its figures will grow.
export const isRunningMonth = (label: string, now = Date.now()): boolean =>
  label === new Date(now).toISOString().slice(0, 7);

// "Mar 2025", "Mar and Apr 2025"-style lists for notices, cut short when long.
export function listMonths(labels: string[]): string {
  const names = labels.map(formatMonthLabel);
  if (names.length <= 1) return names.join("");
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more months`] : names;
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}

// How many calendar months a period label covers: 1 for "2021-03", 2 for the
// combined "2021-01 & 02" bucket. Distribution counts and month counts differ
// exactly by these multi-month buckets.
export function monthsInLabel(label: string): number {
  const combined = label.match(/^(\d{4})-(\d{2}) & (\d{2})$/);
  return combined ? Number(combined[3]) - Number(combined[2]) + 1 : 1;
}

// Inclusive calendar span between two "YYYY-MM" labels, in months (null when
// either label doesn't parse — e.g. the combined "2021-01 & 02" bucket).
export function monthSpan(first: string, last: string): number | null {
  const parse = (label: string) => {
    const match = label.match(/^(\d{4})-(\d{2})/);
    return match ? Number(match[1]) * 12 + Number(match[2]) : null;
  };
  const a = parse(first);
  const b = parse(last);
  return a === null || b === null ? null : Math.abs(b - a) + 1;
}

// "4 years 1 month" from a month count.
export function formatDuration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (rest > 0 || years === 0) parts.push(`${rest} month${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}

// Month count with a year breakdown once it reaches a year, e.g. "13 (1 Year and 1 Month)".
export function formatMonthCount(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return String(months);
  const parts = [`${years} Year${years === 1 ? "" : "s"}`];
  if (rest > 0) parts.push(`${rest} Month${rest === 1 ? "" : "s"}`);
  return `${months} (${parts.join(" and ")})`;
}

// The Months stat card. When the number of distributions differs from the
// calendar span they cover (a skipped month, a combined first bucket), the
// count is not a duration — say "49 (over 4 years 3 months)" instead of
// re-expressing the count as years, which would contradict the page badge.
export function formatMonthsStat(count: number, spanMonths: number | null): string {
  if (spanMonths === null || spanMonths === count) return formatMonthCount(count);
  return `${count} (over ${formatDuration(spanMonths)})`;
}

// Wei bigint -> PNK as a plain number rounded to 2 decimals (for spreadsheet exports).
export function toPnkNumber(wei: bigint): number {
  return Number((wei * 100n) / WEI) / 100;
}

export function hexToWei(hex: string | undefined): bigint {
  if (!hex) return 0n;
  try {
    return BigInt(hex.startsWith("0x") || hex.startsWith("-0x") ? hex : `0x${hex}`);
  } catch {
    return 0n;
  }
}

export function toWei(value: string | undefined): bigint {
  try {
    return BigInt(value || "0");
  } catch {
    return 0n;
  }
}

export function shortAddress(addr: string): string {
  return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";
}

export function toCsv(rows: string[][]): string {
  return rows
    .map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(","))
    .join("\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
