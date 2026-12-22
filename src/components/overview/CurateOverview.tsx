import { ReactNode, useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtWhole } from "components/charts/utils";
import { Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { CurateData, countEntries, countTotalEntries } from "hooks/useCurateRewards";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { formatDuration, formatMonthLabel, formatPNKWhole, monthSpan, toPnkNumber, toWei } from "utils/format";
import { fillMonths } from "utils/timeline";

import { change, MonthStrip, NOT_LOADED, Overview, SupplyFact } from "./OverviewSections";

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
  entriesTotal: number;
  entriesTotalIsFloor: boolean; // true when some months have no recoverable count
  typicalEntries: number | null; // all-time avg entries per month (known months)
  avgSubLast12: number | null; // avg PNK per submission, last 12 months
  volumeMultiple: number | null; // entries last 12 vs first 12
  priceDivision: number | null; // per-submission price first 12 vs last 12
  maxMonthlySub: number; // highest monthly submission spend ever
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
    const registries = new Set<string>();
    for (const { snapshot } of data.periods) {
      totalWei += toWei(snapshot.totals?.total);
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
      entriesTotal: known(ascending).reduce((a, b) => a + b, 0),
      // A month with an unknown or floor count makes the total a floor too,
      // and the UI marks it with a trailing "+".
      entriesTotalIsFloor: ascending.some((r) => r.entries === null || !r.entriesExact),
      typicalEntries,
      avgSubLast12,
      volumeMultiple,
      priceDivision,
      maxMonthlySub,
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
  children: ReactNode; // the table, right under the overview
}

export function CurateOverview({ data, month, onSelect, children }: CurateOverviewProps) {
  const theme = useTheme();
  const m = useCurateOverview(data);
  if (m.ascending.length === 0) return <>{children}</>;

  const first = m.ascending[0];
  const latest = m.ascending[m.ascending.length - 1];

  // Months without a row keep their place on the axis.
  const rows = new Map(m.ascending.map((row) => [row.label, row]));
  const axis = fillMonths([...rows.keys(), ...data.missing]).map((label) => ({ label, row: rows.get(label) }));
  const previous = m.ascending[m.ascending.length - 2];
  // Nothing was paid for a month the index doesn't list. One it does list but
  // that failed to load is unknown, which is not the same.
  const gap = (label: string) => (data.missing.includes(label) ? NOT_LOADED : "no distribution");
  const nothing = (label: string) => (data.missing.includes(label) ? null : 0);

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
        values: row ? [row.sub, row.atq, row.rem] : [nothing(label), nothing(label), nothing(label)],
        note: !row ? gap(label) : row.entries === null ? undefined : `${entriesLabel(row)} entries`,
      })
    ),
    onSelect,
  };
  if (month !== undefined) {
    return (
      <>
        <MonthStrip {...timeline} selected={month} />
        {children}
      </>
    );
  }

  return (
    <>
      <Overview
        {...timeline}
        label={`Paid for ${formatMonthLabel(latest.label)}`}
        value={fmtWhole(latest.total)}
        latest={
          <>
            {latest.entries !== null && (
              <>
                For <b>{entriesLabel(latest)} accepted entries</b>
              </>
            )}
            {previous && change(latest.total, previous.total, previous.label).replace(/^, /, latest.entries !== null ? ", " : "")}.
          </>
        }
        note={
          <>
            The average month paid <b>{formatPNKWhole(m.totalWei / BigInt(m.months))} PNK</b> for about{" "}
            <b>{m.typicalEntries === null ? "—" : fmtWhole(m.typicalEntries)} entries</b>. Submission rewards have never exceeded{" "}
            <b>{fmtWhole(m.maxMonthlySub)} PNK a month</b>.
          </>
        }
      />

      {children}

      <Panel style={{ marginTop: 44 }}>
        <PanelBody>
          <h2 style={{ fontSize: 19, marginBottom: 8 }}>
            {m.volumeMultiple !== null && m.volumeMultiple > 1 && m.priceDivision !== null && m.priceDivision > 1
              ? "More entries each month, at a lower price each"
              : "Entries each month, and what each one cost"}
          </h2>
          <Prose>
            {m.spendMultiple !== null && m.volumeMultiple !== null ? (
              <>
                From the first 12 rewarded months to the last 12, accepted entries{" "}
                <b>
                  {m.volumeMultiple >= 1 ? "grew" : "shrank"} {mult(up(m.volumeMultiple))}×
                </b>{" "}
                and the PNK paid for them{" "}
                <b>
                  {m.spendMultiple >= 1 ? "grew" : "shrank"} {mult(up(m.spendMultiple))}×
                </b>
                .
              </>
            ) : (
              <>How many entries were accepted, and what each accepted submission was paid.</>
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
                  values: [row ? row.entries : nothing(label)],
                  display: row && row.entries !== null ? entriesLabel(row) : undefined,
                  note: row ? undefined : gap(label),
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
                  note: row ? undefined : gap(label),
                }))}
                series={[{ name: "PNK per submission", color: theme.curate }]}
                height={170}
                onSelect={onSelect}
                labelLast
              />
            </figure>
          </Pair>
        </PanelBody>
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
              Over the last 12 months.
              {m.priceDivision !== null && <> {mult(up(m.priceDivision))}× {m.priceDivision >= 1 ? "less" : "more"} than in the first 12.</>}
            </dd>
          </div>
          <div>
            <dt>Contributors paid</dt>
            <dd>{m.contributors.toLocaleString()}</dd>
            <dd>Independent curators. No recipient is guaranteed a monthly allocation.</dd>
          </div>
        </Facts>
      </Panel>
    </>
  );
}
