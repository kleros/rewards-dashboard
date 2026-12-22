import { useMemo, useState } from "react";
import styled, { useTheme } from "styled-components";

import { AddressLabel, CopyButton } from "components/Address";
import Amount from "components/Amount";
import { SecondaryButton } from "components/Buttons";
import ErrorState from "components/ErrorState";
import FetchProgress from "components/FetchProgress";
import { DownloadIcon } from "components/Icons";
import Notice from "components/Notice";
import { CurateOverview } from "components/overview/CurateOverview";
import PageHeader from "components/PageHeader";
import { Foot, Muted } from "components/Panel";
import RewardsTable, { Column, Row } from "components/RewardsTable";
import ScopeBar from "components/ScopeBar";
import StatsRow, { Stat } from "components/StatsRow";
import { BarAmount, HeatVal, makeHeat } from "components/TableCells";
import { PROGRAMS } from "consts/programs";
import {
  CurateData,
  CurateSnapshot,
  avgWei,
  countEntries,
  countTotalEntries,
  sumLines,
  useCurateRewards,
} from "hooks/useCurateRewards";
import { useScope } from "hooks/useScope";
import { walletPath } from "utils/address";
import { AtqSplit, atqCells, monthAtqSplit, shownAtqSplit } from "utils/curateAtq";
import {
  downloadBlob,
  formatDuration,
  formatMonthLabel,
  formatMonthsStat,
  formatPNK,
  monthSpan,
  toCsv,
  toPnkNumber,
  toWei,
} from "utils/format";

// ATQ that cannot be split into submissions and removals: one amount for both
// ATQ columns, drawn as a band across them with its number centered, so it
// never reads as either column's.
const BothBand = styled.span`
  display: block;
  padding: 1px 10px;
  border: 1px solid ${({ theme }) => theme.lineStrong};
  border-radius: 6px;
  text-align: center;
`;

const BothNote = styled.span`
  margin-right: 8px;
  font-size: 12px;
  font-weight: 400;
  color: ${({ theme }) => theme.textFaint};
`;

const NOT_SPLIT_TITLE =
  "ATQ submissions and removals together: the published data does not split this ATQ between them";

function AtqNotSplit({ amount }: { amount: bigint }) {
  return (
    <BothBand title={NOT_SPLIT_TITLE}>
      <BothNote>submissions + removals</BothNote>
      <Amount wei={amount} />
    </BothBand>
  );
}

const HeatKey = styled(Muted)`
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    display: flex;
  }

  i {
    width: 16px;
    height: 10px;
  }
`;

const monthSearchText = (row: Row) => `${row.month} ${formatMonthLabel(String(row.month))}`;

function walletRows(snapshot: CurateSnapshot, atqSplit: Record<string, AtqSplit> | null): Row[] {
  return Object.entries(snapshot.recipients ?? {}).map(([addr, recipient]) => {
    const submissions = sumLines(recipient.submissions);
    const removals = sumLines(recipient.removals);
    const atq = sumLines(recipient.atq);
    return {
      addr,
      submissions,
      removals,
      atq,
      ...atqCells(atqSplit?.[addr] ?? null),
      total: submissions + removals + atq,
    };
  });
}

function grandRows(data: CurateData): Row[] {
  return Object.entries(data.grandTotals).map(([addr, totals]) => ({ addr, ...totals }));
}

function monthlyRows(data: CurateData): Row[] {
  return data.periods.map((period) => {
    const { label, snapshot } = period;
    const totals = snapshot.totals ?? {};
    const submissions = toWei(totals.submissions);
    const entryTotal = countTotalEntries(snapshot);
    return {
      month: label,
      entries: BigInt(entryTotal?.value ?? -1),
      // "+" marks a floor: some category counts are unrecoverable (2024-10's
      // aggregate ATQ payment), so the true total is at least this.
      entriesSuffix: entryTotal && !entryTotal.exact ? "+" : "",
      submissions,
      avgSubmission: avgWei(submissions, countEntries(snapshot, "submissions")) ?? -1n,
      removals: toWei(totals.removals),
      atq: toWei(totals.atq),
      // None for a month whose ATQ cannot be split: its ATQ is then shown
      // once, across both ATQ columns (see monthlyColumns), and sorts last.
      ...atqCells(monthAtqSplit(period)),
      total: toWei(totals.total),
    };
  });
}

// Per-category rewards and averages — the second stats row in every scope.
// ATQ is shown split when the caller passes its split (atqSplit), and named
// as both kinds together when it has ATQ and no split.
function breakdownStats(s: {
  submissions: bigint;
  avgSubmission: bigint | null;
  removals: bigint;
  avgRemoval: bigint | null;
  atq: bigint;
  atqSplit: AtqSplit | null;
}): Stat[] {
  return [
    { label: "Submission rewards", value: `${formatPNK(s.submissions)} PNK` },
    {
      label: "Avg reward per submission",
      value: s.avgSubmission === null ? "—" : `${formatPNK(s.avgSubmission)} PNK`,
    },
    { label: "Removal rewards", value: `${formatPNK(s.removals)} PNK` },
    // Removals only exist since 2025-08 — hide the average (rather than
    // showing "—") for the many periods where there is nothing to average.
    ...(s.avgRemoval === null
      ? []
      : [{ label: "Avg reward per removal", value: `${formatPNK(s.avgRemoval)} PNK` }]),
    ...(s.atqSplit
      ? [
          { label: "ATQ submission rewards", value: `${formatPNK(s.atqSplit.submissions)} PNK` },
          { label: "ATQ removal rewards", value: `${formatPNK(s.atqSplit.removals)} PNK` },
        ]
      : [
          {
            label: s.atq > 0n ? "ATQ rewards (submissions + removals)" : "ATQ rewards",
            value: `${formatPNK(s.atq)} PNK`,
          },
        ]),
  ];
}

function summaryStats(data: CurateData): Stat[] {
  let submissions = 0n;
  let removals = 0n;
  let atq = 0n;
  for (const g of Object.values(data.grandTotals)) {
    submissions += g.submissions;
    removals += g.removals;
    atq += g.atq;
  }
  const total = submissions + removals + atq;
  // The all-time averages are only honest if every period's denominator is
  // known; a single unrecoverable count degrades them to "—"/hidden.
  let submissionCount: number | null = 0;
  let removalCount: number | null = 0;
  for (const { snapshot } of data.periods) {
    const subs = countEntries(snapshot, "submissions");
    const rems = countEntries(snapshot, "removals");
    if (submissionCount !== null) submissionCount = subs === null ? null : submissionCount + subs;
    if (removalCount !== null) removalCount = rems === null ? null : removalCount + rems;
  }
  // "Months" counts rewarded months, not calendar months (rewards skipped
  // 2023-07/08). The last-12 card only renders when the newest 12 loaded
  // periods really are 12 consecutive calendar months — a failed fetch in
  // that window (or a future index gap) would otherwise silently shift it.
  const months = data.periods.length;
  // Rewarded months can span more calendar months than were paid (skipped
  // months) — formatMonthsStat keeps the count and span distinct.
  const span = months > 0 ? monthSpan(data.periods[months - 1].label, data.periods[0].label) : null;
  const newest12 = data.periods.slice(0, 12);
  const monthIndex = (label: string): number | null => {
    const match = label.match(/^(\d{4})-(\d{2})$/);
    return match ? Number(match[1]) * 12 + Number(match[2]) : null;
  };
  const indexes = newest12.map((p) => monthIndex(p.label));
  const last12Contiguous =
    months > 12 &&
    indexes.every((idx, i) => idx !== null && (i === 0 || (indexes[i - 1] ?? 0) - idx === 1));
  const last12 = newest12.reduce((sum, { snapshot }) => {
    for (const r of Object.values(snapshot.recipients ?? {}))
      sum += sumLines(r.submissions) + sumLines(r.removals) + sumLines(r.atq);
    return sum;
  }, 0n);
  return [
    // "Months rewarded", because two calendar months inside the window
    // (2023-07/08) had no distribution — the "(over …)" span says so.
    { label: "Months", value: formatMonthsStat(months, span) },
    { label: "Recipients", value: Object.keys(data.grandTotals).length.toLocaleString() },
    {
      label: `Total distributed (${months} rewarded month${months === 1 ? "" : "s"})`,
      value: `${formatPNK(total)} PNK`,
    },
    ...(last12Contiguous ? [{ label: "Total (last 12 months)", value: `${formatPNK(last12)} PNK` }] : []),
    { label: "Avg per month", value: `${formatPNK(total / BigInt(months))} PNK` },
    ...breakdownStats({
      submissions,
      avgSubmission: avgWei(submissions, submissionCount),
      removals,
      avgRemoval: avgWei(removals, removalCount),
      atq,
      // the all-time split, as the Monthly Totals footer shows it
      atqSplit: atq > 0n ? data.atqAllTime : null,
    }),
  ];
}

function periodStats(month: string, data: CurateData): Stat[] {
  const period = data.periods.find((p) => p.label === month);
  const snapshot = period?.snapshot ?? {};
  const totals = snapshot.totals ?? {};
  const submissions = toWei(totals.submissions);
  const entries = countTotalEntries(snapshot);
  return [
    { label: "Month", value: formatMonthLabel(month) },
    { label: "Recipients", value: Object.keys(snapshot.recipients ?? {}).length.toLocaleString() },
    {
      label: "Entries",
      value: entries === null ? "—" : `${entries.value.toLocaleString()}${entries.exact ? "" : "+"}`,
    },
    { label: "Total distributed", value: `${formatPNK(toWei(totals.total))} PNK` },
    ...breakdownStats({
      submissions,
      avgSubmission: avgWei(submissions, countEntries(snapshot, "submissions")),
      removals: toWei(totals.removals),
      avgRemoval: avgWei(toWei(totals.removals), countEntries(snapshot, "removals")),
      atq: toWei(totals.atq),
      atqSplit: shownAtqSplit(period)?.total ?? null,
    }),
  ];
}

// A month's recipients show its ATQ split when it can be split (atqSplit);
// the Summary, and months that cannot be split, keep one ATQ column.
function walletColumns(atqSplit: boolean): Column[] {
  const atqColumns: Column[] = atqSplit
    ? [
        { key: "atqSubmissions", label: "ATQ submissions", align: "right" },
        { key: "atqRemovals", label: "ATQ removals", align: "right" },
      ]
    : [{ key: "atq", label: "ATQ", align: "right" }];
  return [
    {
      key: "addr",
      label: "Recipient",
      align: "left",
      render: (row) => <AddressLabel address={String(row.addr)} />,
      extra: (row) => <CopyButton value={String(row.addr)} />,
    },
    { key: "submissions", label: "Submissions", align: "right" },
    { key: "removals", label: "Removals", align: "right" },
    ...atqColumns,
    { key: "total", label: "Total PNK", align: "right" },
  ];
}

// Month-by-month columns: dimmed zeros, a single-hue heat wash
// on the per-submission average, and a proportional bar beside the total.
// ATQ is two columns, submissions and removals; a month whose ATQ cannot be
// split shows it once across both, and so does the footer when the all-time
// ATQ cannot be split (atqFooterSplit false).
function monthlyColumns(
  heat: (value: number) => string,
  maxTotal: bigint,
  color: string,
  atqFooterSplit: boolean
): Column[] {
  const notSplit = (row: Row) => (row.atqSubmissions as bigint | undefined) === undefined;
  return [
    { key: "month", label: "Month", render: (row) => formatMonthLabel(String(row.month)) },
    {
      key: "entries",
      label: "Entries",
      align: "right",
      render: (row) =>
        (row.entries as bigint) < 0n ? "—" : `${Number(row.entries).toLocaleString()}${row.entriesSuffix ?? ""}`,
    },
    { key: "submissions", label: "Submissions", align: "right" },
    { key: "removals", label: "Removals", align: "right" },
    {
      key: "atqSubmissions",
      label: "ATQ submissions",
      align: "right",
      span: (row) => (notSplit(row) ? 2 : 1),
      footerSpan: atqFooterSplit ? 1 : 2,
      render: (row) => (notSplit(row) ? <AtqNotSplit amount={row.atq as bigint} /> : <Amount wei={row.atqSubmissions as bigint} />),
    },
    { key: "atqRemovals", label: "ATQ removals", align: "right" },
    {
      key: "avgSubmission",
      label: "Per submission",
      align: "right",
      render: (row) =>
        (row.avgSubmission as bigint) < 0n ? (
          "—"
        ) : (
          <HeatVal $bg={heat(toPnkNumber(row.avgSubmission as bigint))}>
            <Amount wei={row.avgSubmission as bigint} />
          </HeatVal>
        ),
    },
    {
      key: "total",
      label: "Total PNK",
      align: "right",
      render: (row) => <BarAmount wei={row.total as bigint} max={maxTotal} color={color} />,
    },
  ];
}

export default function CurateRewards() {
  const theme = useTheme();
  const { phase, progress, errors, data, retry } = useCurateRewards();
  const labels = useMemo(() => data?.periods.map((period) => period.label) ?? null, [data]);
  const { scope, open, explorer } = useScope(labels);
  const month = scope.view === "month" ? scope.month : null;
  const isMonths = scope.view === "months";
  // Search survives view switches, held here because the table remounts per
  // view. Two states because one searches addresses and the other months.
  const [recipientSearch, setRecipientSearch] = useState("");
  const [monthSearch, setMonthSearch] = useState("");

  const monthTotals = useMemo(
    () => Object.fromEntries((data?.periods ?? []).map((p) => [p.label, toWei(p.snapshot.totals?.total)])),
    [data]
  );

  // The open month's ATQ by recipient, when it is shown split (null in the
  // other views, and for months that cannot be split).
  const openMonthAtq = useMemo(
    () => (month === null ? null : shownAtqSplit(data?.periods.find((p) => p.label === month))?.byRecipient ?? null),
    [data, month]
  );

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    if (isMonths) return monthlyRows(data);
    if (month === null) return grandRows(data);
    return walletRows(data.periods.find((p) => p.label === month)?.snapshot ?? {}, openMonthAtq);
  }, [data, month, isMonths, openMonthAtq]);

  // Heat scale over the per-submission averages and bar scale over the month
  // totals — computed on the monthly rows, consumed by the table renders.
  const monthly = useMemo(() => {
    if (!data || !isMonths) return null;
    const perSub = rows.filter((r) => (r.avgSubmission as bigint) >= 0n).map((r) => toPnkNumber(r.avgSubmission as bigint));
    const heat = makeHeat(Math.min(...perSub, Infinity), Math.max(...perSub, -Infinity), theme.curate);
    let maxTotal = 0n;
    let entriesSum = 0;
    let entriesExact = true;
    let entriesAnyKnown = false;
    let sub = 0n;
    let rem = 0n;
    let atq = 0n;
    let tot = 0n;
    let subEntries: number | null = 0;
    for (const { snapshot } of data.periods) {
      const count = countTotalEntries(snapshot);
      if (count === null) entriesExact = false;
      else {
        entriesAnyKnown = true;
        entriesSum += count.value;
        if (!count.exact) entriesExact = false;
      }
      const subCount = countEntries(snapshot, "submissions");
      if (subEntries !== null) subEntries = subCount === null ? null : subEntries + subCount;
      sub += toWei(snapshot.totals?.submissions);
      rem += toWei(snapshot.totals?.removals);
      atq += toWei(snapshot.totals?.atq);
      const total = toWei(snapshot.totals?.total);
      tot += total;
      if (total > maxTotal) maxTotal = total;
    }
    const overallAvg = avgWei(sub, subEntries);
    // The all-time ATQ split, when every month's can be split; otherwise the
    // all-time ATQ once, across both ATQ columns (the empty entry is covered).
    const atqSplit = data.atqAllTime;
    const footer = [
      `All ${data.periods.length} rewarded months`,
      entriesAnyKnown ? `${entriesSum.toLocaleString()}${entriesExact ? "" : "+"}` : "—",
      <Amount key="sub" wei={sub} />,
      <Amount key="rem" wei={rem} />,
      ...(atqSplit
        ? [<Amount key="atqSplit.submissions" wei={atqSplit.submissions} />, <Amount key="atqSplit.removals" wei={atqSplit.removals} />]
        : [<AtqNotSplit key="atq" amount={atq} />, ""]),
      overallAvg === null ? "—" : <Amount key="overallAvg" wei={overallAvg} />,
      <Amount key="tot" wei={tot} />,
    ];
    return { heat, maxTotal, footer, atqSplitAllTime: atqSplit !== null };
  }, [data, isMonths, rows, theme]);

  function downloadCsv() {
    // The ATQ split columns follow the table: always on Monthly Totals (empty
    // for a month that cannot be split), and on a month that is shown split.
    // "ATQ rewards" stays, so every export keeps each month's whole ATQ.
    const atqSplitColumns = isMonths || openMonthAtq !== null;
    const atqSplitCell = (value: unknown) => (typeof value === "bigint" ? formatPNK(value) : "");
    const header = [
      isMonths ? "Month" : "Recipient",
      ...(isMonths ? ["Entries"] : []),
      "Submission rewards (PNK)",
      "Removal rewards (PNK)",
      "ATQ rewards (PNK)",
      ...(atqSplitColumns ? ["ATQ submission rewards (PNK)", "ATQ removal rewards (PNK)"] : []),
      ...(isMonths ? ["Avg reward per submission (PNK)"] : []),
      "Total (PNK)",
    ];
    const body = rows.map((row) => [
      String(isMonths ? row.month : row.addr),
      ...(isMonths ? [(row.entries as bigint) < 0n ? "" : `${row.entries}${row.entriesSuffix ?? ""}`] : []),
      formatPNK(row.submissions as bigint),
      formatPNK(row.removals as bigint),
      formatPNK(row.atq as bigint),
      ...(atqSplitColumns ? [atqSplitCell(row.atqSubmissions), atqSplitCell(row.atqRemovals)] : []),
      ...(isMonths
        ? [(row.avgSubmission as bigint) < 0n ? "" : formatPNK(row.avgSubmission as bigint)]
        : []),
      formatPNK(row.total as bigint),
    ]);
    downloadBlob(
      new Blob([toCsv([header, ...body])], { type: "text/csv" }),
      `curate-rewards-${month ?? (isMonths ? "monthly-totals" : "summary")}.csv`
    );
  }

  const badge = useMemo(() => {
    if (!data || data.periods.length === 0) return undefined;
    const span = monthSpan(data.periods[data.periods.length - 1].label, data.periods[0].label);
    return `${span === null ? "" : `Running ${formatDuration(span)} · `}${data.periods.length} monthly distributions`;
  }, [data]);

  return (
    <>
      <PageHeader
        program={PROGRAMS.curate}
        badge={phase === "done" ? badge : undefined}
        description={
          <>
            Kleros Curate pays independent contributors to build and maintain public registries of{" "}
            <strong>address tags, tokens and domains</strong>: the datasets wallets and explorers use to tell users what
            they are signing. Contributors submit entries, anyone can challenge them, and only entries that survive
            review are paid, monthly, in PNK on Gnosis.
          </>
        }
      />

      {phase === "fetching" && <FetchProgress title="Reading every month from IPFS" progress={progress} unit="snapshots" />}
      {phase === "error" && <ErrorState message={errors[0]} onRetry={retry} />}

      {phase === "done" && data && (
        <>
          {errors.length > 0 && (
            <Notice tone="error" onRetry={retry}>
              <b>Some rewards are missing.</b> {errors.length} month{errors.length > 1 ? "s" : ""} didn't load, so the
              totals below leave {errors.length > 1 ? "them" : "it"} out.
            </Notice>
          )}
          <CurateOverview data={data} month={month ?? undefined} onSelect={(label) => open({ view: "month", month: label })} />
          <div ref={explorer}>
            <ScopeBar
              scope={scope}
              months={monthTotals}
              color={theme.curate}
              onOpen={open}
              actions={
                <SecondaryButton type="button" onClick={downloadCsv}>
                  <DownloadIcon /> CSV
                </SecondaryButton>
              }
            />
          </div>
          {!isMonths && <StatsRow stats={month === null ? summaryStats(data) : periodStats(month, data)} />}
          <RewardsTable
            key={month ?? scope.view}
            caption={isMonths ? "Curate rewards by month" : "Curate rewards by recipient"}
            columns={
              isMonths && monthly
                ? monthlyColumns(monthly.heat.at, monthly.maxTotal, theme.curate, monthly.atqSplitAllTime)
                : walletColumns(openMonthAtq !== null)
            }
            rows={rows}
            defaultSortKey={isMonths ? "month" : undefined}
            noun={isMonths ? ["month", "months"] : ["recipient", "recipients"]}
            searchPlaceholder={isMonths ? "Search months, like Nov 2026" : "Search by wallet address"}
            searchText={isMonths ? monthSearchText : undefined}
            search={isMonths ? monthSearch : recipientSearch}
            onSearchChange={isMonths ? setMonthSearch : setRecipientSearch}
            footer={isMonths && monthly ? monthly.footer : undefined}
            aside={
              isMonths && monthly ? (
                <HeatKey>
                  Average per submission: lower
                  <span>
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                      <i key={t} style={{ background: monthly.heat.atT(t) }} />
                    ))}
                  </span>
                  higher
                </HeatKey>
              ) : undefined
            }
            rowHref={(row) =>
              isMonths ? `/curate?month=${encodeURIComponent(String(row.month))}` : walletPath(String(row.addr))
            }
          />
          <Foot>
            {isMonths
              ? "Open a month to see everyone it paid."
              : "Open a recipient to see each entry that wallet was paid for."}
            {isMonths && monthly && !monthly.atqSplitAllTime
              ? " “Submissions + removals” marks ATQ the published data does not split between them."
              : ""}
          </Foot>
        </>
      )}
    </>
  );
}
