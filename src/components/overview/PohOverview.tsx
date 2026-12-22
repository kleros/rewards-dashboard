import { useMemo } from "react";
import { useTheme } from "styled-components";

import TimelineChart, { TimelinePoint } from "components/charts/TimelineChart";
import { fmtCompact, fmtWhole } from "components/charts/utils";
import { Facts, Pair, Panel, PanelBody, Prose } from "components/Panel";
import { usePnkTotalSupply } from "hooks/usePnkTotalSupply";
import { PohData } from "hooks/usePohRewards";
import { formatDuration, formatMonthLabel, formatPNKWhole, monthSpan, toPnkNumber } from "utils/format";
import { countHumans, sumAmounts } from "utils/pohRewards";

import { MonthStrip, Overview, SupplyFact } from "./OverviewSections";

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
}

export function PohOverview({ data, month, onSelect }: PohOverviewProps) {
  const theme = useTheme();
  const m = usePohOverview(data);
  if (m.ascending.length === 0) return null;

  const first = m.ascending[0];
  const latest = m.ascending[m.ascending.length - 1];
  const hasBonus = m.bonuses > 0;

  // With no stake bonus loaded the airdrop is the only series, and the chart
  // title names it.
  const timeline = {
    title: "PNK rewarded per month",
    series: hasBonus
      ? [
          { name: "Airdrop claims", color: theme.poh },
          { name: "Stake bonus", color: theme.seriesB },
        ]
      : [{ name: "Airdrop claims", color: theme.poh }],
    points: m.ascending.map(
      (row): TimelinePoint => ({
        label: row.label,
        values: hasBonus ? [row.airdrop, row.stakeBonus] : [row.airdrop],
        note:
          `${row.claims.toLocaleString()} claims` +
          (row.bonuses > 0 ? `, ${row.bonuses.toLocaleString()} bonus${row.bonuses === 1 ? "" : "es"}` : ""),
      })
    ),
    onSelect,
  };
  if (month !== undefined) return <MonthStrip {...timeline} selected={month} />;

  return (
    <>
      <Overview
        {...timeline}
        label="Paid to date"
        wei={m.totalWei}
        latest={
          <>
            {formatMonthLabel(latest.label)} rewarded <b>{latest.humans.toLocaleString()} humans</b> with{" "}
            <b>{fmtWhole(latest.total)} PNK</b>.
          </>
        }
        note={
          <>
            Every registered human in Proof of Humanity v2 can claim{" "}
            <b>
              once: {m.uniformAmount ? "a fixed" : "on average"} {formatPNKWhole(m.perClaimWei)} PNK
            </b>
            , paid on Gnosis the moment they claim.
            {hasBonus && (
              <>
                {" "}
                Keeping at least 1,200 PNK staked in the Humanity court for six months earns{" "}
                <b>
                  {m.uniformBonus ? "" : "on average "}
                  {formatPNKWhole(m.perBonusWei)} PNK more
                </b>
                .
              </>
            )}{" "}
            Each column is humans choosing to claim that month
            {hasBonus ? ", plus the stake bonuses whose six months ended in it" : ""}.
          </>
        }
        facts={
          <Facts>
            <div>
              <dt>Humans who claimed</dt>
              <dd>{m.claims.toLocaleString()}</dd>
              <dd>Since {formatMonthLabel(first.label)}. One claim per registered human, ever.</dd>
            </div>
            <div>
              <dt>{m.uniformAmount ? "Paid for every claim" : "Average per claim"}</dt>
              <dd>
                {formatPNKWhole(m.perClaimWei)}
                <small>PNK</small>
              </dd>
              <dd>
                {m.uniformAmount
                  ? "The same amount whether someone claims first or last."
                  : "Across all claims to date."}
              </dd>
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
            <SupplyFact supplyPct={m.supplyPct} supplyWei={m.supplyWei} duration={m.duration} color={theme.poh} />
          </Facts>
        }
      />

      <Panel>
        <PanelBody>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>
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
                points={m.ascending.map((row) => ({ label: row.label, values: [row.claims] }))}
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
                  {fmtWhole(first.cumulative)} after {formatMonthLabel(first.label)}, {fmtWhole(latest.cumulative)} after{" "}
                  {formatMonthLabel(latest.label)}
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
      </Panel>
    </>
  );
}
