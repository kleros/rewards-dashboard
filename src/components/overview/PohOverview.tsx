import { ReactNode, useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtCompact, fmtWhole } from "components/charts/utils";
import { Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { PohData } from "hooks/usePohRewards";
import { formatDuration, formatMonthLabel, formatPNKWhole, isRunningMonth, monthSpan, toPnkNumber } from "utils/format";
import { countHumans, sumAmounts } from "utils/pohRewards";

import { change, MonthStrip, Overview, SupplyFact } from "./OverviewSections";

interface MonthRow {
  label: string;
  claims: number;
  bonuses: number;
  humans: number;
  airdrop: number; // PNK
  stakeBonus: number; // PNK
  total: number; // PNK
  cumulative: number; // PNK paid up to and including this month
}

function usePohOverview(data: PohData) {
  const supplyWei = usePnkTotalSupply();
  return useMemo(() => {
    let cumulativeWei = 0n;
    const ascending: MonthRow[] = [...data.months].reverse().map((month) => {
      cumulativeWei += month.total;
      return {
        label: month.label,
        claims: month.claims,
        bonuses: month.bonuses,
        humans: month.humans,
        airdrop: toPnkNumber(month.airdrop),
        stakeBonus: toPnkNumber(month.stakeBonus),
        total: toPnkNumber(month.total),
        cumulative: toPnkNumber(cumulativeWei),
      };
    });

    const claims = data.rewards.filter((reward) => reward.kind === "airdrop");
    const bonuses = data.rewards.filter((reward) => reward.kind === "stakeBonus");
    const airdropWei = sumAmounts(claims);
    const bonusWei = sumAmounts(bonuses);
    const totalWei = airdropWei + bonusWei;
    const span =
      ascending.length > 0 ? monthSpan(ascending[0].label, ascending[ascending.length - 1].label) : null;

    // Only call an amount "fixed" if every fetched payment really is the same
    // amount — otherwise present the average as an average.
    const uniform = (rewards: typeof claims) => rewards.length > 0 && rewards.every((r) => r.amount === rewards[0].amount);

    return {
      ascending,
      months: data.months.length,
      humans: countHumans(data.rewards),
      claims: claims.length,
      bonuses: bonuses.length,
      bonusHumans: countHumans(bonuses),
      // bonuses count in the month they were earned, so the first one paid is found by its payment date
      firstPaidMonth: bonuses.length > 0 ? bonuses.map((r) => r.paidAt).sort()[0].slice(0, 7) : null,
      totalWei,
      bonusWei,
      perClaimWei: claims.length > 0 ? airdropWei / BigInt(claims.length) : 0n,
      uniformAmount: uniform(claims),
      perBonusWei: bonuses.length > 0 ? bonusWei / BigInt(bonuses.length) : 0n,
      uniformBonus: uniform(bonuses),
      duration: span === null ? null : formatDuration(span),
      supplyPct: Number((totalWei * 10000n) / supplyWei) / 100,
      supplyWei,
    };
  }, [data, supplyWei]);
}

interface PohOverviewProps {
  data: PohData;
  month?: string; // the open month, if one is
  onSelect: (month: string) => void;
  children: ReactNode; // the table, right under the overview
}

export function PohOverview({ data, month, onSelect, children }: PohOverviewProps) {
  const theme = useTheme();
  const m = usePohOverview(data);
  if (m.ascending.length === 0) return <>{children}</>;

  const first = m.ascending[0];
  // Claims come in live, so the newest month can still be filling up. The last
  // full one leads.
  const newest = m.ascending[m.ascending.length - 1];
  const latest = m.ascending.filter((row) => !isRunningMonth(row.label)).pop() ?? newest;
  const previous = m.ascending[m.ascending.indexOf(latest) - 1];
  const hasBonus = m.bonuses > 0;

  // With no stake bonus loaded the airdrop is the only series, and the chart
  // title names it.
  const timeline = {
    title: "PNK rewarded per month",
    series: hasBonus
      ? [
          { name: "Airdrop claims", color: theme.poh },
          { name: "Stake bonus", color: theme.staking },
        ]
      : [{ name: "Airdrop claims", color: theme.poh }],
    points: m.ascending.map(
      (row): TimelinePoint => ({
        label: row.label,
        values: hasBonus ? [row.airdrop, row.stakeBonus] : [row.airdrop],
        partial: isRunningMonth(row.label),
        note:
          (isRunningMonth(row.label) ? "so far: " : "") +
          `${row.claims.toLocaleString()} claims` +
          (row.bonuses > 0 ? `, ${row.bonuses.toLocaleString()} bonus${row.bonuses === 1 ? "" : "es"}` : ""),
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
        label={`Paid for ${formatMonthLabel(latest.label)}${latest === newest && isRunningMonth(latest.label) ? ", so far" : ""}`}
        value={fmtWhole(latest.total)}
        latest={
          <>
            To <b>{latest.humans.toLocaleString()} humans</b>
            {previous && change(latest.total, previous.total, previous.label)}.
            {newest !== latest && (
              <>
                {" "}
                {formatMonthLabel(newest.label)} so far: {fmtWhole(newest.total)} PNK to {newest.humans.toLocaleString()}.
              </>
            )}
          </>
        }
        note={
          <>
            A claim pays{" "}
            <b>
              {m.uniformAmount ? "" : "on average "}
              {formatPNKWhole(m.perClaimWei)} PNK
            </b>
            , once per human.
            {hasBonus && (
              <>
                {" "}
                The stake bonus adds{" "}
                <b>
                  {m.uniformBonus ? "" : "on average "}
                  {formatPNKWhole(m.perBonusWei)} PNK
                </b>{" "}
                for keeping PNK staked for six months.
              </>
            )}
          </>
        }
      />

      {children}

      <Panel style={{ marginTop: 44 }}>
        <PanelBody>
          <h2 style={{ fontSize: 19, marginBottom: 8 }}>
            {m.claims.toLocaleString()} humans in {m.months} month{m.months === 1 ? "" : "s"}. One claim each.
          </h2>
          <Prose>
            Claims arrive as humans verify, so <b>the airdrop rewards personhood, not activity</b>.
            {hasBonus && <> The stake bonus follows each claim by at least six months.</>}
          </Prose>
          <Pair>
            <figure>
              <figcaption>
                Humans claiming each month
                <span>
                  {first.claims.toLocaleString()} in {formatMonthLabel(first.label)}, {latest.claims.toLocaleString()} in{" "}
                  {formatMonthLabel(latest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="Humans claiming"
                points={m.ascending.map((row) => ({
                  label: row.label,
                  values: [row.claims],
                  partial: isRunningMonth(row.label),
                  note: isRunningMonth(row.label) ? "so far" : undefined,
                }))}
                series={[{ name: "Claims", color: theme.poh }]}
                height={170}
                onSelect={onSelect}
                labelLast
              />
            </figure>
            <figure>
              <figcaption>
                Running total of PNK paid
                <span>
                  {fmtWhole(first.cumulative)} after {formatMonthLabel(first.label)}, {fmtWhole(newest.cumulative)} after{" "}
                  {formatMonthLabel(newest.label)}
                </span>
              </figcaption>
              <TimelineChart
                name="Running total of PNK paid"
                kind="line"
                points={m.ascending.map((row) => ({
                  label: row.label,
                  values: [row.cumulative],
                }))}
                series={[{ name: "Paid so far", color: theme.poh }]}
                height={170}
                format={fmtCompact}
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
            color={theme.poh}
          />
          <div>
            <dt>Humans who claimed</dt>
            <dd>{m.claims.toLocaleString()}</dd>
            <dd>Since {formatMonthLabel(first.label)}. One claim per registered human, ever.</dd>
          </div>
          {hasBonus && m.firstPaidMonth !== null && (
            <div>
              <dt>Stake bonuses paid</dt>
              <dd>{m.bonuses.toLocaleString()}</dd>
              <dd>
                {formatPNKWhole(m.bonusWei)} PNK to {m.bonusHumans.toLocaleString()} humans, since{" "}
                {formatMonthLabel(m.firstPaidMonth)}.
              </dd>
            </div>
          )}
        </Facts>
      </Panel>
    </>
  );
}
