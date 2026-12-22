import { useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtWhole } from "components/charts/utils";
import { Chip, Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { StakingData } from "hooks/useStakingRewards";
import { formatDuration, formatMonthLabel, monthSpan, monthsInLabel, toPnkNumber } from "utils/format";

import { MonthStrip, Overview, SupplyFact } from "./OverviewSections";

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

const mult = (value: number): string => {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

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
    const first12 = ascending.slice(0, 12);
    // Same window as the hero figure (all-time average per month).
    const typicalJurors = avg(ascending.map((r) => r.jurors));
    const jurorsLast = avg(last12.map((r) => r.jurors));
    const jurorsFirst = avg(first12.map((r) => r.jurors));
    const perLast = avg(last12.map((r) => r.perJuror).filter((v): v is number => v !== null));
    const perFirst = avg(first12.map((r) => r.perJuror).filter((v): v is number => v !== null));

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
      typicalJurors,
      jurorsMultiple: ascending.length >= 24 && jurorsFirst && jurorsLast ? jurorsLast / jurorsFirst : null,
      perJurorDivision: ascending.length >= 24 && perFirst && perLast ? perFirst / perLast : null,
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
}

export function StakingOverview({ data, month, onSelect }: StakingOverviewProps) {
  const theme = useTheme();
  const m = useStakingOverview(data);
  if (m.ascending.length === 0) return null;

  const first = m.ascending[0];
  const latest = m.ascending[m.ascending.length - 1];
  const firstYear = first.label.slice(0, 4);

  const timeline = {
    title: "PNK paid per month",
    series: [
      { name: "Mainnet", color: theme.staking },
      { name: "Gnosis", color: theme.seriesB },
    ],
    points: m.ascending.map(
      (row): TimelinePoint => ({
        label: row.label,
        values: [row.mainnet, row.gnosis],
        note: `${row.jurors.toLocaleString()} jurors`,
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
        wei={m.totalWei / BigInt(m.monthsCovered)}
        latest={
          <>
            {formatMonthLabel(latest.label)} paid <b>{fmtWhole(latest.total)} PNK</b> to{" "}
            <b>{latest.jurors.toLocaleString()} jurors</b>.
          </>
        }
        note={
          <>
            That reaches about <b>{m.typicalJurors === null ? "—" : fmtWhole(m.typicalJurors)} staking jurors</b> in a
            typical month, split in proportion to each juror's stake.
            {m.gnosisShareLast12 !== null && (
              <>
                {" "}
                Over the last 12 months, <b>{m.gnosisShareLast12}% was paid on Gnosis</b> and the rest on Mainnet.
              </>
            )}
          </>
        }
        facts={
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
                Distinct addresses since {formatMonthLabel(first.label)}
                {m.chains.length > 0 && <>, on {m.chains.join(" and ")}</>}.
              </dd>
            </div>
            <div>
              <dt>Average per juror, per month</dt>
              <dd>
                {m.avgPerJurorLast12 === null ? "—" : fmtWhole(m.avgPerJurorLast12)}
                <small>PNK</small>
              </dd>
              <dd>
                Over the last 12 months{" "}
                {m.perJurorDivision !== null && (
                  <Chip>
                    {m.perJurorDivision >= 1 ? "↓" : "↑"}{" "}
                    {mult(m.perJurorDivision >= 1 ? m.perJurorDivision : 1 / m.perJurorDivision)}× vs {firstYear}
                  </Chip>
                )}
              </dd>
            </div>
          </Facts>
        }
      />

      <Panel>
        <PanelBody>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>
            {m.jurorsMultiple !== null && m.perJurorDivision !== null
              ? `Jurors ${m.jurorsMultiple >= 1 ? "up" : "down"} ${mult(m.jurorsMultiple >= 1 ? m.jurorsMultiple : 1 / m.jurorsMultiple)}×. ` +
                `Reward per juror ${m.perJurorDivision >= 1 ? "down" : "up"} ${mult(m.perJurorDivision >= 1 ? m.perJurorDivision : 1 / m.perJurorDivision)}×.`
              : "Who the budget reaches, month by month"}
          </h2>
          <Prose>
            {m.jurorsMultiple !== null && <>First 12 distributions against the last 12. </>}
            Each month's budget is split between every staked juror, so{" "}
            <b>the reward per juror follows both the budget and how many jurors share it</b>.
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
                points={m.ascending.map((row) => ({ label: row.label, values: [row.jurors] }))}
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
                points={m.ascending.map((row) => ({
                  label: row.label,
                  values: [row.perJuror],
                  // Multi-month buckets plot their monthly average, so say so.
                  note: row.monthCount > 1 ? "monthly average" : undefined,
                }))}
                series={[{ name: "PNK per juror", color: theme.staking }]}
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
