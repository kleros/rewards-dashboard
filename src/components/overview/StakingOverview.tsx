import { ReactNode, useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtWhole } from "components/charts/utils";
import { Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { StakingData } from "hooks/useStakingRewards";
import { formatDuration, formatMonthLabel, formatPNKWhole, formatStart, monthSpan, monthsInLabel, toPnkNumber } from "utils/format";
import { fillMonths } from "utils/timeline";

import { change, MonthStrip, NOT_LOADED, Overview, SupplyFact } from "./OverviewSections";

interface MonthRow {
  label: string;
  monthCount: number; // calendar months this bucket covers (2 for "2021-01 & 02")
  mainnet: number;
  gnosis: number;
  total: number; // the actual distribution total, unnormalized
  jurors: number;
  perJuror: number | null; // per juror PER MONTH — multi-month buckets are averaged
}

const avg = (values: number[]): number | null =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function useStakingOverview(data: StakingData) {
  const supplyWei = usePnkTotalSupply();
  return useMemo(() => {
    const ascending: MonthRow[] = [...data.months].reverse().map((label) => {
      const bucket = data.monthData[label] ?? { mainnet: {}, gnosis: {} };
      let mainnet = 0n;
      let gnosis = 0n;
      for (const amount of Object.values(bucket.mainnet)) mainnet += amount;
      for (const amount of Object.values(bucket.gnosis)) gnosis += amount;
      const jurors = new Set([...Object.keys(bucket.mainnet), ...Object.keys(bucket.gnosis)]).size;
      const total = toPnkNumber(mainnet + gnosis);
      const monthCount = monthsInLabel(label);
      return {
        label,
        monthCount,
        mainnet: toPnkNumber(mainnet),
        gnosis: toPnkNumber(gnosis),
        total,
        jurors,
        // Normalize to a monthly rate so the combined Jan+Feb 2021 bucket
        // (two months of rewards in one distribution) doesn't read as one
        // month — and doesn't inflate the first-year baseline below.
        perJuror: jurors > 0 ? total / monthCount / jurors : null,
      };
    });

    let totalWei = 0n;
    let mainnetWei = 0n;
    let gnosisWei = 0n;
    for (const totals of Object.values(data.grandTotals)) {
      mainnetWei += totals.mainnet;
      gnosisWei += totals.gnosis;
      totalWei += totals.mainnet + totals.gnosis;
    }
    const chains = [mainnetWei > 0n ? "Mainnet" : null, gnosisWei > 0n ? "Gnosis" : null].filter(
      (name): name is string => name !== null
    );

    const last12 = ascending.slice(-12);
    const perLast = avg(last12.map((r) => r.perJuror).filter((v): v is number => v !== null));

    const gnosisLast12 = last12.reduce((sum, r) => sum + r.gnosis, 0);
    const totalLast12 = last12.reduce((sum, r) => sum + r.total, 0);

    const span =
      ascending.length > 0 ? monthSpan(ascending[0].label, ascending[ascending.length - 1].label) : null;

    return {
      ascending,
      months: data.months.length,
      // Calendar months covered: the combined first bucket spans two, so the
      // per-month average divides by this rather than the distribution count.
      monthsCovered: ascending.reduce((sum, row) => sum + monthsInLabel(row.label), 0),
      jurors: Object.keys(data.grandTotals).length,
      totalWei,
      chains,
      avgPerJurorLast12: perLast,
      gnosisShareLast12: totalLast12 > 0 ? Math.round((gnosisLast12 / totalLast12) * 100) : null,
      duration: span === null ? null : formatDuration(span),
      supplyPct: Number((totalWei * 10000n) / supplyWei) / 100,
      supplyWei,
    };
  }, [data, supplyWei]);
}

interface StakingOverviewProps {
  data: StakingData;
  month?: string; // the open month, if one is
  onSelect: (month: string) => void;
  children: ReactNode; // the table, right under the overview
}

export function StakingOverview({ data, month, onSelect, children }: StakingOverviewProps) {
  const theme = useTheme();
  const m = useStakingOverview(data);
  if (m.ascending.length === 0) return <>{children}</>;

  const first = m.ascending[0];
  const latest = m.ascending[m.ascending.length - 1];
  const previous = m.ascending[m.ascending.length - 2];
  // The payout a year before the latest one, when the months between are all here.
  const yearAgo = m.ascending[m.ascending.length - 13];
  const compare =
    yearAgo && monthSpan(yearAgo.label, latest.label) === 13 && yearAgo.perJuror !== null && latest.perJuror !== null
      ? { ...yearAgo, perJuror: yearAgo.perJuror }
      : null;

  // A month that didn't load keeps its place, so its neighbors are not joined up.
  const rows = new Map(m.ascending.map((row) => [row.label, row]));
  const axis = fillMonths([...rows.keys(), ...data.missing]).map((label) => ({ label, row: rows.get(label) }));
  const note = (label: string, text?: string) =>
    !data.missing.includes(label) ? text : rows.has(label) ? `${text ?? ""}${text ? ", " : ""}part ${NOT_LOADED}` : NOT_LOADED;

  const timeline = {
    title: "PNK paid per month",
    series: [
      { name: "Mainnet", color: theme.staking },
      { name: "Gnosis", color: theme.seriesB },
    ],
    points: axis.map(
      ({ label, row }): TimelinePoint => ({
        label,
        values: row ? [row.mainnet, row.gnosis] : [null, null],
        note: note(label, row && `${row.jurors.toLocaleString()} jurors`),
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
            To <b>{latest.jurors.toLocaleString()} jurors</b>
            {previous && change(latest.total, previous.total, previous.label)}.
          </>
        }
        note={
          <>
            The average month since {first.label.slice(0, 4)} paid{" "}
            <b>{formatPNKWhole(m.totalWei / BigInt(m.monthsCovered))} PNK</b>.
            {m.gnosisShareLast12 !== null && (
              <>
                {" "}
                Over the last 12 months, <b>{m.gnosisShareLast12}% was paid on Gnosis</b> and the rest on Mainnet.
              </>
            )}
          </>
        }
      />

      {children}

      <Panel style={{ marginTop: 44 }}>
        <PanelBody>
          <h2 style={{ fontSize: 19, marginBottom: 8 }}>What each juror gets depends on how many share it</h2>
          <Prose>
            Each month's budget is split between everyone who staked.
            {compare && (
              <>
                {" "}
                For {formatMonthLabel(latest.label)}, <b>{latest.jurors.toLocaleString()} jurors</b> got{" "}
                <b>{fmtWhole(latest.perJuror ?? 0)} PNK</b> each on average. A year earlier it was{" "}
                {compare.jurors.toLocaleString()} jurors and {fmtWhole(compare.perJuror)} PNK each.
              </>
            )}
          </Prose>
          <Pair>
            <figure>
              <figcaption>
                Jurors rewarded each month
                <span>
                  {first.jurors.toLocaleString()} in {formatMonthLabel(first.label)}, {latest.jurors.toLocaleString()} in{" "}
                  {formatMonthLabel(latest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="Jurors rewarded"
                points={axis.map(({ label, row }) => ({ label, values: [row?.jurors ?? null], note: note(label) }))}
                series={[{ name: "Jurors", color: theme.staking }]}
                height={170}
                onSelect={onSelect}
                labelLast
              />
            </figure>
            <figure>
              <figcaption>
                Average PNK per juror, per month
                <span>
                  {first.perJuror === null ? "—" : fmtWhole(first.perJuror)} in {formatMonthLabel(first.label)},{" "}
                  {latest.perJuror === null ? "—" : fmtWhole(latest.perJuror)} in {formatMonthLabel(latest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="Average PNK per juror"
                kind="line"
                points={axis.map(({ label, row }) => ({
                  label,
                  values: [row?.perJuror ?? null],
                  // Multi-month buckets plot their monthly average, so say so.
                  note: note(label, row && row.monthCount > 1 ? "monthly average" : undefined),
                }))}
                series={[{ name: "PNK per juror", color: theme.staking }]}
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
            color={theme.staking}
          />
          <div>
            <dt>Jurors paid</dt>
            <dd>{m.jurors.toLocaleString()}</dd>
            <dd>
              Distinct addresses since {formatStart(first.label)}
              {m.chains.length > 0 && <>, on {m.chains.join(" and ")}</>}.
            </dd>
          </div>
          <div>
            <dt>Average per juror</dt>
            <dd>
              {latest.perJuror === null ? "—" : fmtWhole(latest.perJuror)}
              <small>PNK</small>
            </dd>
            <dd>
              For {formatMonthLabel(latest.label)}.
              {m.avgPerJurorLast12 !== null && <> The last 12 months average {fmtWhole(m.avgPerJurorLast12)} PNK a month.</>}
            </dd>
          </div>
        </Facts>
      </Panel>
    </>
  );
}
