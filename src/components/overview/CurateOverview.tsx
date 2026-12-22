import { useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtWhole } from "components/charts/utils";
import { Chip, Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { CurateData, countEntries, countTotalEntries } from "hooks/useCurateRewards";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { formatDuration, formatMonthLabel, monthSpan, toPnkNumber, toWei } from "utils/format";
import { fillMonths } from "utils/timeline";

import { MonthStrip, Overview, SupplyFact } from "./OverviewSections";

interface MonthRow {
  label: string;
  entries: number | null; // exact count, or a floor when entriesExact is false
  entriesExact: boolean;
  subEntries: number | null;
  sub: number;
  rem: number;
  atq: number;
  total: number;
  perSub: number | null; // PNK paid per accepted submission
}

export interface CurateOverviewModel {
  ascending: MonthRow[];
  months: number;
  contributors: number;
  totalWei: bigint;
  subWei: bigint;
  entriesTotal: number;
  entriesTotalIsFloor: boolean; // true when some months have no recoverable count
  typicalEntries: number | null; // all-time avg entries per month (known months)
  avgSubLast12: number | null; // avg PNK per submission, last 12 months
  volumeMultiple: number | null; // entries last 12 vs first 12
  priceDivision: number | null; // per-submission price first 12 vs last 12
  maxMonthlySub: number; // highest monthly submission spend ever
  recentSubAvg: number | null; // avg monthly submission spend, last 12 months
  spendMultiple: number | null; // total monthly spend, last 12 vs first 12
  registryCount: number; // distinct registries seen in itemized reward lines
  duration: string | null;
  supplyPct: number;
  supplyWei: bigint; // live PNK totalSupply() the percentage is computed against
}

const avg = (values: number[]): number | null =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;

// One multiple to 1 decimal ("7×" reads better than "7.03×", "2.8×" keeps its decimal).
const mult = (value: number): string => {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

export function useCurateOverview(data: CurateData): CurateOverviewModel {
  const supplyWei = usePnkTotalSupply();
  return useMemo(() => {
    const ascending: MonthRow[] = [...data.periods].reverse().map(({ label, snapshot }) => {
      const totals = snapshot.totals ?? {};
      const sub = toPnkNumber(toWei(totals.submissions));
      const subEntries = countEntries(snapshot, "submissions");
      const entryTotal = countTotalEntries(snapshot);
      return {
        label,
        entries: entryTotal?.value ?? null,
        entriesExact: entryTotal?.exact ?? false,
        subEntries,
        sub,
        rem: toPnkNumber(toWei(totals.removals)),
        atq: toPnkNumber(toWei(totals.atq)),
        total: toPnkNumber(toWei(totals.total)),
        perSub: subEntries && subEntries > 0 ? sub / subEntries : null,
      };
    });

    let totalWei = 0n;
    let subWei = 0n;
    const registries = new Set<string>();
    for (const { snapshot } of data.periods) {
      totalWei += toWei(snapshot.totals?.total);
      subWei += toWei(snapshot.totals?.submissions);
      for (const recipient of Object.values(snapshot.recipients ?? {})) {
        for (const line of [...(recipient.submissions ?? []), ...(recipient.removals ?? [])]) {
          if (line.registry) registries.add(line.registry);
        }
      }
    }

    const known = (rows: MonthRow[]) => rows.filter((r) => r.entries !== null).map((r) => r.entries as number);
    const knownPer = (rows: MonthRow[]) => rows.filter((r) => r.perSub !== null).map((r) => r.perSub as number);

    const last12 = ascending.slice(-12);
    const first12 = ascending.slice(0, 12);
    // Same window as the hero figure (all-time average per month), so "that
    // buys about N entries" pairs like with like.
    const typicalEntries = avg(known(ascending));
    const entriesLast = avg(known(last12));
    const avgSubLast12 = avg(knownPer(last12));
    const entriesFirst = avg(known(first12));
    const perFirst = avg(knownPer(first12));

    const volumeMultiple =
      ascending.length >= 24 && entriesFirst && entriesLast ? entriesLast / entriesFirst : null;
    const priceDivision =
      ascending.length >= 24 && perFirst && avgSubLast12 ? perFirst / avgSubLast12 : null;

    const maxMonthlySub = Math.max(...ascending.map((r) => r.sub), 0);
    const recentSubAvg = avg(last12.map((r) => r.sub));
    const spendFirst = avg(first12.map((r) => r.total));
    const spendLast = avg(last12.map((r) => r.total));
    const spendMultiple = ascending.length >= 24 && spendFirst && spendLast ? spendLast / spendFirst : null;

    const span =
      ascending.length > 0 ? monthSpan(ascending[0].label, ascending[ascending.length - 1].label) : null;

    return {
      ascending,
      months: data.periods.length,
      contributors: Object.keys(data.grandTotals).length,
      totalWei,
      subWei,
      entriesTotal: known(ascending).reduce((a, b) => a + b, 0),
      // A month with an unknown or floor count makes the total a floor too,
      // and the UI marks it with a trailing "+".
      entriesTotalIsFloor: ascending.some((r) => r.entries === null || !r.entriesExact),
      typicalEntries,
      avgSubLast12,
      volumeMultiple,
      priceDivision,
      maxMonthlySub,
      recentSubAvg,
      spendMultiple,
      registryCount: registries.size,
      duration: span === null ? null : formatDuration(span),
      supplyPct: Number((totalWei * 10000n) / supplyWei) / 100,
      supplyWei,
    };
  }, [data, supplyWei]);
}

const entriesLabel = (row: { entries: number | null; entriesExact: boolean }): string =>
  row.entries === null ? "—" : `${row.entries.toLocaleString()}${row.entriesExact ? "" : "+"}`;

const up = (ratio: number) => (ratio >= 1 ? ratio : 1 / ratio);

interface CurateOverviewProps {
  data: CurateData;
  month?: string; // the open month, if one is
  onSelect: (month: string) => void;
}

export function CurateOverview({ data, month, onSelect }: CurateOverviewProps) {
  const theme = useTheme();
  const m = useCurateOverview(data);
  if (m.ascending.length === 0) return null;

  const first = m.ascending[0];
  const latest = m.ascending[m.ascending.length - 1];
  const firstYear = first.label.slice(0, 4);

  // Months without a distribution keep their place on the axis.
  const rows = new Map(m.ascending.map((row) => [row.label, row]));
  const axis = fillMonths([...rows.keys()]).map((label) => ({ label, row: rows.get(label) }));
  const NO_DISTRIBUTION = "no distribution";

  const timeline = {
    title: "PNK paid per month",
    series: [
      { name: "Submissions", color: theme.curate },
      { name: "ATQ", color: theme.seriesB },
      { name: "Removals", color: theme.seriesC },
    ],
    points: axis.map(
      ({ label, row }): TimelinePoint => ({
        label,
        values: row ? [row.sub, row.atq, row.rem] : [0, 0, 0],
        note: !row ? NO_DISTRIBUTION : row.entries === null ? undefined : `${entriesLabel(row)} entries`,
      })
    ),
    onSelect,
  };
  if (month !== undefined) return <MonthStrip {...timeline} selected={month} />;

  return (
    <>
      <Overview
        {...timeline}
        label="Average paid per month"
        wei={m.totalWei / BigInt(m.months)}
        latest={
          <>
            {formatMonthLabel(latest.label)} paid <b>{fmtWhole(latest.total)} PNK</b>
            {latest.entries !== null && (
              <>
                {" "}
                for <b>{entriesLabel(latest)} entries</b>
              </>
            )}
            .
          </>
        }
        note={
          <>
            That buys about <b>{m.typicalEntries === null ? "—" : fmtWhole(m.typicalEntries)} accepted entries</b> in a
            typical month, shared between the contributors who produced them. Submission rewards have never exceeded{" "}
            <b>{fmtWhole(m.maxMonthlySub)} PNK a month</b>
            {m.recentSubAvg !== null && <> (about {fmtWhole(m.recentSubAvg)} over the last 12)</>}
            {m.volumeMultiple !== null && (
              <>
                , while monthly volume {m.volumeMultiple >= 1 ? "grew" : "shrank"} {mult(up(m.volumeMultiple))}× since{" "}
                {firstYear}
              </>
            )}
            .
          </>
        }
        facts={
          <Facts>
            <SupplyFact
              totalWei={m.totalWei}
              supplyPct={m.supplyPct}
              supplyWei={m.supplyWei}
              duration={m.duration}
              color={theme.curate}
            />
            <div>
              <dt>Entries curated</dt>
              <dd>
                {m.entriesTotal.toLocaleString()}
                {m.entriesTotalIsFloor ? "+" : ""}
              </dd>
              <dd>
                {m.registryCount > 1 && <>Across {m.registryCount} registries. </>}
                Every one is publicly listed, challengeable and on-chain.
              </dd>
            </div>
            <div>
              <dt>Average per submission</dt>
              <dd>
                {m.avgSubLast12 === null ? "—" : fmtWhole(m.avgSubLast12)}
                <small>PNK</small>
              </dd>
              <dd>
                Over the last 12 months{" "}
                {m.priceDivision !== null && (
                  <Chip>
                    {m.priceDivision >= 1 ? "↓" : "↑"} {mult(up(m.priceDivision))}× vs {firstYear}
                  </Chip>
                )}
              </dd>
            </div>
            <div>
              <dt>Contributors paid</dt>
              <dd>{m.contributors.toLocaleString()}</dd>
              <dd>Independent curators. No recipient is guaranteed a monthly allocation.</dd>
            </div>
          </Facts>
        }
      />

      <Panel>
        <PanelBody>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>
            {m.volumeMultiple !== null && m.priceDivision !== null
              ? `Volume ${m.volumeMultiple >= 1 ? "up" : "down"} ${mult(up(m.volumeMultiple))}×. ` +
                `Price per submission ${m.priceDivision >= 1 ? "down" : "up"} ${mult(up(m.priceDivision))}×.`
              : "What the registries absorbed, month by month"}
          </h2>
          <Prose>
            {m.volumeMultiple !== null && m.volumeMultiple > 1 && m.priceDivision !== null && m.priceDivision > 1 ? (
              <>
                The registries absorb far more work than they did in {firstYear}, and each accepted submission costs a
                fraction of what it used to.
              </>
            ) : (
              <>How much work the registries absorbed, and what each accepted submission cost.</>
            )}
            {m.spendMultiple !== null && m.volumeMultiple !== null && (
              <>
                {" "}
                <b>
                  The monthly spend {m.spendMultiple >= 1 ? "grew" : "shrank"} {mult(up(m.spendMultiple))}× while the work{" "}
                  {m.volumeMultiple >= 1 ? "grew" : "shrank"} {mult(up(m.volumeMultiple))}×
                </b>
                , comparing the first 12 rewarded months with the last 12.
              </>
            )}
          </Prose>
          <Pair>
            <figure>
              <figcaption>
                Entries accepted each month
                <span>
                  {entriesLabel(first)} in {formatMonthLabel(first.label)}, {entriesLabel(latest)} in{" "}
                  {formatMonthLabel(latest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="Entries accepted"
                points={axis.map(({ label, row }) => ({
                  label,
                  values: [row ? row.entries : 0],
                  display: row && row.entries !== null ? entriesLabel(row) : undefined,
                  note: row ? undefined : NO_DISTRIBUTION,
                }))}
                series={[{ name: "Entries", color: theme.curate }]}
                height={170}
                onSelect={onSelect}
                labelLast
              />
            </figure>
            <figure>
              <figcaption>
                PNK paid per accepted submission
                <span>
                  {first.perSub === null ? "—" : fmtWhole(first.perSub)} in {formatMonthLabel(first.label)},{" "}
                  {latest.perSub === null ? "—" : fmtWhole(latest.perSub)} in {formatMonthLabel(latest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="PNK per accepted submission"
                kind="line"
                points={axis.map(({ label, row }) => ({
                  label,
                  values: [row?.perSub ?? null],
                  display: row ? undefined : "—",
                  note: row ? undefined : NO_DISTRIBUTION,
                }))}
                series={[{ name: "PNK per submission", color: theme.curate }]}
                height={170}
                onSelect={onSelect}
                labelLast
              />
            </figure>
          </Pair>
        </PanelBody>
      </Panel>
    </>
  );
}
