import { useMemo } from "react";
import { useTheme } from "styled-components";

import { AddressLabel, CopyButton, Mono } from "components/Address";
import Amount from "components/Amount";
import { SecondaryButton } from "components/Buttons";
import ErrorState from "components/ErrorState";
import FetchProgress from "components/FetchProgress";
import { DownloadIcon } from "components/Icons";
import Notice from "components/Notice";
import { PohOverview } from "components/overview/PohOverview";
import PageHeader from "components/PageHeader";
import { Foot } from "components/Panel";
import RewardsTable, { Column, Row } from "components/RewardsTable";
import ScopeBar from "components/ScopeBar";
import StatsRow, { Stat } from "components/StatsRow";
import { BarAmount } from "components/TableCells";
import { PROGRAMS } from "consts/programs";
import { PohData, PohReward, usePohRewards } from "hooks/usePohRewards";
import { useKept } from "hooks/useKept";
import { useScope } from "hooks/useScope";
import { walletPath } from "utils/address";
import {
  downloadBlob,
  formatDuration,
  formatMonthLabel,
  monthSearchText,
  formatMonthsStat,
  formatPNK,
  monthSpan,
  shortAddress,
  toCsv,
} from "utils/format";
import { countHumans, walletTotals } from "utils/pohRewards";

const rowSearchText = (row: Row) => monthSearchText(String(row.month));

function monthlyRows(data: PohData): Row[] {
  return data.months.map((month) => ({
    month: month.label,
    humans: BigInt(month.humans),
    airdrop: month.airdrop,
    stakeBonus: month.stakeBonus,
    total: month.total,
  }));
}

// One table row per wallet, for all time or for one month.
function walletRows(rewards: PohReward[]): Row[] {
  return walletTotals(rewards).map((wallet) => ({
    addr: wallet.address,
    humanity: wallet.humanityId,
    airdrop: wallet.airdrop,
    stakeBonus: wallet.stakeBonus,
    total: wallet.total,
  }));
}

function scopeStats(label: string | null, data: PohData): Stat[] {
  const isAllTime = label === null;
  const month = isAllTime ? undefined : data.months.find((candidate) => candidate.label === label);
  const rewards = isAllTime ? data.rewards : month?.rewards ?? [];
  let airdrop = 0n;
  let stakeBonus = 0n;
  let claims = 0;
  let bonuses = 0;
  for (const reward of rewards) {
    if (reward.kind === "airdrop") {
      airdrop += reward.amount;
      claims++;
    } else {
      stakeBonus += reward.amount;
      bonuses++;
    }
  }
  const span =
    data.months.length > 0 ? monthSpan(data.months[data.months.length - 1].label, data.months[0].label) : null;
  return [
    ...(isAllTime ? [{ label: "Months", value: formatMonthsStat(data.months.length, span) }] : []),
    { label: "Humans rewarded", value: countHumans(rewards).toLocaleString() },
    { label: "Total distributed", value: `${formatPNK(airdrop + stakeBonus)} PNK` },
    { label: `Airdrop · ${claims.toLocaleString()} claim${claims === 1 ? "" : "s"}`, value: `${formatPNK(airdrop)} PNK` },
    {
      label: `Stake bonus · ${bonuses.toLocaleString()} payment${bonuses === 1 ? "" : "s"}`,
      value: `${formatPNK(stakeBonus)} PNK`,
    },
  ];
}

const walletColumns: Column[] = [
  {
    key: "addr",
    label: "Recipient",
    render: (row) => <AddressLabel address={String(row.addr)} />,
    extra: (row) => <CopyButton value={String(row.addr)} />,
  },
  {
    key: "humanity",
    label: "Humanity ID",
    render: (row) => <Mono title={String(row.humanity)}>{shortAddress(String(row.humanity))}</Mono>,
  },
  { key: "airdrop", label: "Airdrop", align: "right" },
  { key: "stakeBonus", label: "Stake bonus", align: "right" },
  { key: "total", label: "Total PNK", align: "right" },
];

function monthlyColumns(maxTotal: bigint, color: string): Column[] {
  return [
    { key: "month", label: "Month", render: (row) => formatMonthLabel(String(row.month)) },
    {
      key: "humans",
      label: "Humans rewarded",
      align: "right",
      render: (row) => Number(row.humans).toLocaleString(),
    },
    { key: "airdrop", label: "Airdrop", align: "right" },
    { key: "stakeBonus", label: "Stake bonus", align: "right" },
    {
      key: "total",
      label: "Total PNK",
      align: "right",
      render: (row) => <BarAmount wei={row.total as bigint} max={maxTotal} color={color} />,
    },
  ];
}

export default function PohRewards() {
  const theme = useTheme();
  const { phase, progress, errors, data, retry } = usePohRewards();
  const labels = useMemo(() => data?.months.map((m) => m.label) ?? null, [data]);
  const { scope, open, explorer, unknownMonth } = useScope(labels);
  const month = scope.view === "month" ? scope.month : null;
  const isMonths = scope.view === "months";
  // Search survives view switches, held here because the table remounts per
  // view. Two states because one searches addresses and the other months.
  const [recipientSearch, setRecipientSearch] = useKept("recipient search", "");
  const [monthSearch, setMonthSearch] = useKept("month search", "");

  const monthTotals = useMemo(() => Object.fromEntries((data?.months ?? []).map((m) => [m.label, m.total])), [data]);

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    if (isMonths) return monthlyRows(data);
    if (month === null) return walletRows(data.rewards);
    return walletRows(data.months.find((m) => m.label === month)?.rewards ?? []);
  }, [data, month, isMonths]);

  const monthly = useMemo(() => {
    if (!data || !isMonths) return null;
    let maxTotal = 0n;
    let airdrop = 0n;
    let stakeBonus = 0n;
    for (const month of data.months) {
      airdrop += month.airdrop;
      stakeBonus += month.stakeBonus;
      if (month.total > maxTotal) maxTotal = month.total;
    }
    // Humans are counted once across all months: someone paid the airdrop in
    // one month and the stake bonus in another is one human.
    const footer = [
      `All ${data.months.length} months`,
      <span key="humans" title="Each human once, though the airdrop and the stake bonus are paid in different months">
        {countHumans(data.rewards).toLocaleString()}
      </span>,
      <Amount key="airdrop" wei={airdrop} />,
      <Amount key="stakeBonus" wei={stakeBonus} />,
      <Amount key="total" wei={airdrop + stakeBonus} />,
    ];
    return { maxTotal, footer };
  }, [data, isMonths]);

  const badge = useMemo(() => {
    if (!data || data.months.length === 0) return undefined;
    const span = monthSpan(data.months[data.months.length - 1].label, data.months[0].label);
    return `${span === null ? "" : `Running ${formatDuration(span)} · `}one claim per human`;
  }, [data]);

  function downloadCsv() {
    const header = isMonths
      ? ["Month", "Humans rewarded", "Airdrop (PNK)", "Stake bonus (PNK)", "Total (PNK)"]
      : ["Recipient", "Humanity ID", "Airdrop (PNK)", "Stake bonus (PNK)", "Total (PNK)"];
    const amounts = (row: Row) => [
      formatPNK(row.airdrop as bigint),
      formatPNK(row.stakeBonus as bigint),
      formatPNK(row.total as bigint),
    ];
    const body = rows.map((row) =>
      isMonths
        ? [String(row.month), String(row.humans), ...amounts(row)]
        : [String(row.addr), String(row.humanity), ...amounts(row)]
    );
    downloadBlob(
      new Blob([toCsv([header, ...body])], { type: "text/csv" }),
      `poh-rewards-${month ?? (isMonths ? "monthly-totals" : "summary")}${errors.length > 0 ? "-partial" : ""}.csv`
    );
  }

  return (
    <>
      <PageHeader
        program={PROGRAMS.poh}
        badge={phase === "done" ? badge : undefined}
        description={
          <>
            Every <strong>verified human</strong> can claim a PNK airdrop once. Keeping at least 1,200 PNK staked in the
            Humanity court for six months earns a <strong>stake bonus</strong> of 1,200 PNK more, counted in the month
            the six months ended.
          </>
        }
      />

      {phase === "fetching" && <FetchProgress title="Reading claims from the subgraph" progress={progress} />}
      {phase === "error" && <ErrorState message={errors[0]} onRetry={retry} />}

      {phase === "done" && data && (
        <>
          {errors.length > 0 && (
            <Notice tone="error" onRetry={retry}>
              <b>Some stake bonus payments are missing.</b> The totals below leave out what couldn't be loaded (
              {errors.join("; ")}).
            </Notice>
          )}
          {unknownMonth !== null && (
            <Notice>No Proof of Humanity rewards for {formatMonthLabel(unknownMonth)}. Showing all months.</Notice>
          )}
          <PohOverview data={data} month={month ?? undefined} onSelect={(label) => open({ view: "month", month: label })} />
          <div ref={explorer}>
            <ScopeBar
              scope={scope}
              months={monthTotals}
              color={theme.poh}
              onOpen={open}
              actions={
                <SecondaryButton type="button" onClick={downloadCsv}>
                  <DownloadIcon /> CSV
                </SecondaryButton>
              }
            />
          </div>
          {!isMonths && <StatsRow stats={scopeStats(month, data)} />}
          <RewardsTable
            key={month ?? scope.view}
            caption={isMonths ? "Proof of Humanity rewards by month" : "Proof of Humanity rewards by recipient"}
            columns={isMonths && monthly ? monthlyColumns(monthly.maxTotal, theme.poh) : walletColumns}
            rows={rows}
            defaultSortKey={isMonths ? "month" : undefined}
            noun={isMonths ? ["month", "months"] : ["recipient", "recipients"]}
            searchPlaceholder={isMonths ? "Search months, like Nov 2026" : "Search by wallet address"}
            searchText={isMonths ? rowSearchText : undefined}
            search={isMonths ? monthSearch : recipientSearch}
            onSearchChange={isMonths ? setMonthSearch : setRecipientSearch}
            footer={isMonths && monthly ? monthly.footer : undefined}
            rowHref={(row) =>
              isMonths ? `/poh?month=${encodeURIComponent(String(row.month))}` : walletPath(String(row.addr))
            }
          />
          <Foot>
            {isMonths ? "Open a month to see everyone it paid. " : "Open a recipient to see their payments. "}
            Stake bonus payments come from {data.bonusSnapshots} monthly snapshot{data.bonusSnapshots === 1 ? "" : "s"} on
            IPFS.
          </Foot>
        </>
      )}
    </>
  );
}
