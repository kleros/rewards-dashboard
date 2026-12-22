import { useMemo, useState } from "react";
import { useTheme } from "styled-components";
import type { WorkBook } from "xlsx";

import { AddressLabel, CopyButton } from "components/Address";
import Amount from "components/Amount";
import { SecondaryButton } from "components/Buttons";
import ErrorState from "components/ErrorState";
import FetchProgress from "components/FetchProgress";
import { DownloadIcon } from "components/Icons";
import Notice from "components/Notice";
import { StakingOverview } from "components/overview/StakingOverview";
import PageHeader from "components/PageHeader";
import { Foot } from "components/Panel";
import RewardsTable, { Column, Row } from "components/RewardsTable";
import ScopeBar from "components/ScopeBar";
import StatsRow, { Stat } from "components/StatsRow";
import { BarAmount } from "components/TableCells";
import { PROGRAMS } from "consts/programs";
import { useScope } from "hooks/useScope";
import { StakingData, StakingMonthBucket, useStakingRewards } from "hooks/useStakingRewards";
import { walletPath } from "utils/address";
import {
  downloadBlob,
  formatDuration,
  formatMonthLabel,
  formatMonthsStat,
  formatPNK,
  monthSpan,
  monthsInLabel,
  toPnkNumber,
} from "utils/format";

type Xlsx = typeof import("xlsx");

function monthTotalRow(label: string, bucket: StakingMonthBucket): Row {
  let mainnet = 0n;
  let gnosis = 0n;
  for (const amount of Object.values(bucket.mainnet)) mainnet += amount;
  for (const amount of Object.values(bucket.gnosis)) gnosis += amount;
  return { Month: label, "Mainnet (PNK)": mainnet, "Gnosis (PNK)": gnosis, "Total (PNK)": mainnet + gnosis };
}

function monthWalletRows(bucket: StakingMonthBucket): Row[] {
  const addrs = new Set([...Object.keys(bucket.mainnet), ...Object.keys(bucket.gnosis)]);
  return [...addrs].map((addr) => {
    const mainnet = bucket.mainnet[addr] ?? 0n;
    const gnosis = bucket.gnosis[addr] ?? 0n;
    return { Recipient: addr, "Mainnet (PNK)": mainnet, "Gnosis (PNK)": gnosis, "Total (PNK)": mainnet + gnosis };
  });
}

function summaryRows(data: StakingData): Row[] {
  return Object.entries(data.grandTotals).map(([addr, totals]) => ({
    Recipient: addr,
    "Mainnet (PNK)": totals.mainnet,
    "Gnosis (PNK)": totals.gnosis,
    "Total (PNK)": totals.mainnet + totals.gnosis,
  }));
}

// The figures above a recipient table: all time, or one month.
function scopeStats(month: string | null, data: StakingData): Stat[] {
  let first: Stat;
  let recipients: number;
  let mainnet = 0n;
  let gnosis = 0n;
  if (month === null) {
    // Count distributions, not calendar months: the first bucket combined
    // Jan+Feb 2021, so the two figures differ by one, and every other count
    // on the page (badge, overview, table footer) is a distribution count —
    // a calendar-month count here would read as an off-by-one typo next to
    // the badge. The calendar span goes in the "(over ...)" suffix instead.
    first = {
      label: "Months",
      value: formatMonthsStat(
        data.months.length,
        data.months.length > 0 ? monthSpan(data.months[data.months.length - 1], data.months[0]) : null
      ),
    };
    recipients = Object.keys(data.grandTotals).length;
    for (const totals of Object.values(data.grandTotals)) {
      mainnet += totals.mainnet;
      gnosis += totals.gnosis;
    }
  } else {
    const bucket = data.monthData[month] ?? { mainnet: {}, gnosis: {} };
    first = { label: "Month", value: formatMonthLabel(month) };
    recipients = new Set([...Object.keys(bucket.mainnet), ...Object.keys(bucket.gnosis)]).size;
    for (const amount of Object.values(bucket.mainnet)) mainnet += amount;
    for (const amount of Object.values(bucket.gnosis)) gnosis += amount;
  }
  return [
    first,
    { label: "Recipients", value: recipients.toLocaleString() },
    { label: "Mainnet rewards", value: `${formatPNK(mainnet)} PNK` },
    { label: "Gnosis rewards", value: `${formatPNK(gnosis)} PNK` },
    { label: "Total distributed", value: `${formatPNK(mainnet + gnosis)} PNK` },
  ];
}

// The months table: the same rows, plus how many jurors shared each payout. A
// combined distribution's average is per month, as in the chart above it.
function monthlyRows(data: StakingData): Row[] {
  return data.months.map((label) => {
    const bucket = data.monthData[label];
    const row = monthTotalRow(label, bucket);
    const jurors = BigInt(new Set([...Object.keys(bucket.mainnet), ...Object.keys(bucket.gnosis)]).size);
    const total = row["Total (PNK)"] as bigint;
    return { ...row, jurors, perJuror: jurors > 0n ? total / jurors / BigInt(monthsInLabel(label)) : 0n };
  });
}

const monthSearchText = (row: Row) => `${row.Month} ${formatMonthLabel(String(row.Month))}`;

const recipientColumns: Column[] = [
  {
    key: "Recipient",
    label: "Recipient",
    render: (row) => <AddressLabel address={String(row.Recipient)} />,
    extra: (row) => <CopyButton value={String(row.Recipient)} />,
  },
  { key: "Mainnet (PNK)", label: "Mainnet", align: "right" },
  { key: "Gnosis (PNK)", label: "Gnosis", align: "right" },
  { key: "Total (PNK)", label: "Total PNK", align: "right" },
];

function monthColumns(maxTotal: bigint, color: string): Column[] {
  return [
    { key: "Month", label: "Month", render: (row) => formatMonthLabel(String(row.Month)) },
    { key: "jurors", label: "Jurors", align: "right", render: (row) => Number(row.jurors).toLocaleString() },
    { key: "perJuror", label: "Average per juror", align: "right" },
    { key: "Mainnet (PNK)", label: "Mainnet", align: "right" },
    { key: "Gnosis (PNK)", label: "Gnosis", align: "right" },
    {
      key: "Total (PNK)",
      label: "Total PNK",
      align: "right",
      render: (row) => <BarAmount wei={row["Total (PNK)"] as bigint} max={maxTotal} color={color} />,
    },
  ];
}

// XLSX cells hold plain numbers (PNK rounded to 2 decimals), like the original page.
function exportRows(rows: Row[], sortDescBy: string): Record<string, string | number>[] {
  return [...rows]
    .sort((a, b) => {
      const va = a[sortDescBy];
      const vb = b[sortDescBy];
      return typeof va === "bigint" && typeof vb === "bigint" ? (vb < va ? -1 : vb > va ? 1 : 0) : 0;
    })
    .map((row) =>
      Object.fromEntries(Object.entries(row).map(([key, value]) => [key, typeof value === "bigint" ? toPnkNumber(value) : value]))
    );
}

function addSheet(XLSX: Xlsx, wb: WorkBook, name: string, rows: Record<string, string | number>[], widths: number[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = widths.map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
}

// The spreadsheet library is large and only the export needs it, so it is
// loaded when someone asks for the file.
async function downloadXlsx(data: StakingData) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  addSheet(
    XLSX,
    wb,
    "Monthly Totals",
    data.months.map((label) => {
      const row = monthTotalRow(label, data.monthData[label]);
      return Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, typeof value === "bigint" ? toPnkNumber(value) : value])
      );
    }),
    [14, 18, 18, 18]
  );
  addSheet(XLSX, wb, "Summary", exportRows(summaryRows(data), "Total (PNK)"), [44, 20, 20, 20]);
  for (const label of data.months) {
    const rows = monthWalletRows(data.monthData[label]);
    if (rows.length === 0) continue;
    addSheet(XLSX, wb, label, exportRows(rows, "Total (PNK)"), [44, 18, 18, 18]);
  }
  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  downloadBlob(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    "staking-rewards.xlsx"
  );
}

export default function StakingRewards() {
  const theme = useTheme();
  const { phase, progress, errors, data, retry } = useStakingRewards();
  const { scope, open, explorer } = useScope(data?.months ?? null);
  const month = scope.view === "month" ? scope.month : null;
  const isMonths = scope.view === "months";
  // Search survives view switches, held here because the table remounts per
  // view. Two states because one searches addresses and the other months.
  const [recipientSearch, setRecipientSearch] = useState("");
  const [monthSearch, setMonthSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const months = useMemo(() => (data ? monthlyRows(data) : []), [data]);
  const monthTotals = useMemo(
    () => Object.fromEntries(months.map((row) => [String(row.Month), row["Total (PNK)"] as bigint])),
    [months]
  );
  const rows = useMemo<Row[]>(() => {
    if (!data || isMonths) return months;
    return month === null ? summaryRows(data) : monthWalletRows(data.monthData[month] ?? { mainnet: {}, gnosis: {} });
  }, [data, isMonths, month, months]);

  const badge = useMemo(() => {
    if (!data || data.months.length === 0) return undefined;
    const span = monthSpan(data.months[data.months.length - 1], data.months[0]);
    return `${span === null ? "" : `Running ${formatDuration(span)} · `}${data.months.length} monthly distributions`;
  }, [data]);

  const maxTotal = Object.values(monthTotals).reduce((max, total) => (total > max ? total : max), 0n);
  const sum = (key: string) => months.reduce((total, row) => total + (row[key] as bigint), 0n);

  async function exportAll(from: StakingData) {
    setExporting(true);
    try {
      await downloadXlsx(from);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        program={PROGRAMS.staking}
        badge={phase === "done" ? badge : undefined}
        description={
          <>
            Jurors who <strong>stake PNK in Kleros Court</strong> earn monthly rewards on top of arbitration fees, split
            in proportion to each juror's stake. They are paid in PNK on Ethereum Mainnet and Gnosis, and read here from
            the merkle-drop snapshots the court publishes to IPFS.
          </>
        }
      />

      {phase === "fetching" && <FetchProgress title="Reading every distribution from IPFS" progress={progress} unit="snapshots" />}
      {phase === "error" && <ErrorState message={errors[0]} onRetry={retry} />}

      {phase === "done" && data && (
        <>
          {errors.length > 0 && (
            <Notice tone="error" onRetry={retry}>
              <b>Some rewards are missing.</b> {errors.length} snapshot{errors.length > 1 ? "s" : ""} didn't load, so the
              totals below leave {errors.length > 1 ? "them" : "it"} out.
            </Notice>
          )}
          <StakingOverview data={data} month={month ?? undefined} onSelect={(label) => open({ view: "month", month: label })} />
          <div ref={explorer}>
            <ScopeBar
              scope={scope}
              months={monthTotals}
              color={theme.staking}
              onOpen={open}
              actions={
                <SecondaryButton type="button" onClick={() => exportAll(data)} disabled={exporting}>
                  <DownloadIcon /> {exporting ? "Preparing…" : "XLSX"}
                </SecondaryButton>
              }
            />
          </div>
          {!isMonths && <StatsRow stats={scopeStats(month, data)} />}
          <RewardsTable
            key={month ?? scope.view}
            caption={isMonths ? "Staking rewards by month" : "Staking rewards by recipient"}
            columns={isMonths ? monthColumns(maxTotal, theme.staking) : recipientColumns}
            rows={rows}
            defaultSortKey={isMonths ? "Month" : undefined}
            noun={isMonths ? ["distribution", "distributions"] : ["recipient", "recipients"]}
            searchPlaceholder={isMonths ? "Search months, like Nov 2026" : "Search by wallet address"}
            searchText={isMonths ? monthSearchText : undefined}
            search={isMonths ? monthSearch : recipientSearch}
            onSearchChange={isMonths ? setMonthSearch : setRecipientSearch}
            // "Distributions", not "months": the combined Jan & Feb 2021 row is
            // one distribution covering two calendar months.
            footer={
              isMonths
                ? [
                    `All ${rows.length} distributions`,
                    "",
                    "",
                    <Amount key="mainnet" wei={sum("Mainnet (PNK)")} />,
                    <Amount key="gnosis" wei={sum("Gnosis (PNK)")} />,
                    <Amount key="total" wei={sum("Total (PNK)")} />,
                  ]
                : undefined
            }
            rowHref={(row) =>
              isMonths ? `/staking?month=${encodeURIComponent(String(row.Month))}` : walletPath(String(row.Recipient))
            }
          />
          <Foot>
            {isMonths
              ? "Open a month to see everyone it paid."
              : "Open a recipient to see everything that wallet was paid, across all programs."}
          </Foot>
        </>
      )}
    </>
  );
}
