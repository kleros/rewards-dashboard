import { ReactNode, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled, { css, useTheme } from "styled-components";

import { SecondaryButton } from "components/Buttons";
import TimelineChart, { ChartLegend } from "components/charts/TimelineChart";
import { ArrowIcon, CloseIcon } from "components/Icons";
import Notice from "components/Notice";
import { useTitle } from "components/PageHeader";
import { Foot, Headline, Label, Panel, PanelBody, PanelHead } from "components/Panel";
import ProgramLogo from "components/ProgramLogo";
import WalletSearch from "components/WalletSearch";
import { AMBASSADOR_PROFILE } from "consts/ambassadors";
import { PAID_PROGRAMS, PaidProgramId, Program, PROGRAMS } from "consts/programs";
import { useAmbassadorEntries } from "hooks/useAmbassadorEntries";
import { usePohRewards } from "hooks/usePohRewards";
import { useCurateTotals, useStakingTotals } from "hooks/useProgramTotals";
import { NARROW } from "styles/global";
import { formatMonthLabel, formatPNKWhole, formatStart, isRunningMonth, toPnkNumber } from "utils/format";
import type { Phase } from "utils/resource";
import { mergeTimelines, MonthlyAmounts, TimelinePoint } from "utils/timeline";

const Top = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 440px);
  align-items: end;
  gap: 24px 48px;
  margin-bottom: 32px;

  h1 {
    font-size: 15px;
    font-weight: 500;
    letter-spacing: 0;
    color: ${({ theme }) => theme.textSoft};
  }

  h2 {
    margin-bottom: 10px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0;
  }

  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
    margin-bottom: 24px;
  }
`;

const Waiting = styled.span`
  display: inline-block;
  width: 5.2em;
  height: 0.78em;
  border-radius: 0.14em;
  background: ${({ theme }) => theme.line};
  animation: pulse 1.4s ease infinite;
`;

const Programs = styled(Panel)`
  overflow: hidden;
`;

const row = css`
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 150px 150px 18px;
  align-items: center;
  gap: 20px;
  min-height: 80px;
  padding: 16px 28px;
  color: ${({ theme }) => theme.text};

  h3 {
    font-size: 16px;
    font-weight: 600;
  }

  ${NARROW} {
    grid-template-columns: 28px minmax(0, 1fr) minmax(0, 1fr) 18px;
    gap: 10px 12px;
    padding: 16px;

    .name {
      grid-column: 2 / 4;
    }

    .figure {
      align-self: start;
      text-align: left;
    }

    .latest {
      grid-column: 2;
    }
  }

  /* Too narrow for two figures side by side: one a line, its caption opposite. */
  @media (max-width: 380px) {
    row-gap: 6px;

    .figure {
      grid-column: 2 / 5;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      white-space: nowrap;

      b {
        font-size: 15px;
      }
    }
  }
`;

const TotalRow = styled.div`
  ${row}
  border-top: 1px solid ${({ theme }) => theme.lineStrong};

  /* It has no logo or arrow, so its cells say where they go. */
  .name {
    grid-column: 2;

    ${NARROW} {
      grid-column: 2 / 4;
    }
  }
`;

const ProgramRow = styled(Link)`
  ${row}

  & + & {
    border-top: 1px solid ${({ theme }) => theme.line};
  }

  &:hover {
    text-decoration: none;
    background: ${({ theme }) => theme.hover};
  }

  > svg:last-child {
    color: ${({ theme }) => theme.textFaint};
    transition: transform 0.18s ease;
  }

  &:hover > svg:last-child {
    color: ${({ theme }) => theme.accent};
    transform: translateX(3px);
  }

  ${NARROW} {
    > svg:last-child {
      grid-area: 1 / 4;
    }
  }
`;

const FigureCell = styled.span`
  text-align: right;
  font-size: 13px;
  line-height: 1.45;
  color: ${({ theme }) => theme.textFaint};

  b {
    display: block;
    font-size: 17px;
    font-weight: 620;
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: ${({ theme }) => theme.text};
  }
`;

function Figure({ value, caption, className = "" }: { value: ReactNode; caption: ReactNode; className?: string }) {
  return (
    <FigureCell className={`figure ${className}`}>
      <b>{value}</b>
      {caption}
    </FigureCell>
  );
}

function ProgramLine({ program, to, children }: { program: Program; to: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <ProgramRow to={to}>
      <span style={{ display: "flex", color: theme[program.id] }}>
        <ProgramLogo id={program.id} size={28} />
      </span>
      <span className="name">
        <h3>{program.name}</h3>
        <Label as="span">{program.summary}</Label>
      </span>
      {children}
      <ArrowIcon size={18} />
    </ProgramRow>
  );
}

const add = (months: MonthlyAmounts): bigint => Object.values(months).reduce((sum, amount) => sum + amount, 0n);
// The last full month, or the running one when there is no other.
const lastPaid = (axis: TimelinePoint[]) =>
  (axis.filter(({ label }) => !isRunningMonth(label)).pop() ?? axis[axis.length - 1]).label;
const names = (ids: PaidProgramId[]) => ids.map((id) => PROGRAMS[id].name).join(" and ");

interface PaidLineProps {
  id: PaidProgramId;
  phase: Phase;
  months: MonthlyAmounts | null;
  picked: string | null;
  month: string | undefined; // the month to show, the same in every row so that they add up
}

function PaidLine({ id, phase, months, picked, month }: PaidLineProps) {
  const program = PROGRAMS[id];
  const axis = useMemo(() => (phase === "done" && months ? mergeTimelines([months]) : []), [phase, months]);
  if (!months || axis.length === 0) {
    return (
      <ProgramLine program={program} to={program.path}>
        <Figure className="latest" value="…" caption={phase === "error" ? "Didn't load" : "Loading"} />
        <span />
      </ProgramLine>
    );
  }
  const label = month ?? lastPaid(axis);
  const amount = months[label];
  return (
    <ProgramLine
      program={program}
      to={picked !== null && amount ? `${program.path}?month=${encodeURIComponent(picked)}` : program.path}
    >
      <Figure
        className="latest"
        value={amount ? `${formatPNKWhole(amount)} PNK` : "None"}
        caption={`${formatMonthLabel(label)}${amount && isRunningMonth(label) ? ", so far" : ""}`}
      />
      <Figure value={`${formatPNKWhole(add(months))} PNK`} caption={`since ${formatStart(axis[0].label)}`} />
    </ProgramLine>
  );
}

export default function Home() {
  useTitle("Kleros Rewards");
  const theme = useTheme();
  const [params, setParams] = useSearchParams();
  const staking = useStakingTotals();
  const curate = useCurateTotals();
  const poh = usePohRewards();
  const agents = useAmbassadorEntries();

  const pohMonths = useMemo<MonthlyAmounts | null>(
    () => poh.data && Object.fromEntries(poh.data.months.map((month) => [month.label, month.total])),
    [poh.data],
  );
  const programs = {
    staking: { ...staking, months: staking.data },
    curate: { ...curate, months: curate.data },
    poh: { ...poh, months: pohMonths },
  };

  const loading = PAID_PROGRAMS.some((id) => programs[id].phase === "fetching");
  // What the figures leave out: a program, or part of one, that didn't load.
  const missing = PAID_PROGRAMS.filter((id) => programs[id].phase === "error" || programs[id].errors.length > 0);

  const stakingShown = staking.phase === "done" ? staking.data : null;
  const curateShown = curate.phase === "done" ? curate.data : null;
  const pohShown = poh.phase === "done" ? pohMonths : null;
  const timeline = useMemo(
    () => mergeTimelines([stakingShown ?? {}, curateShown ?? {}, pohShown ?? {}]),
    [stakingShown, curateShown, pohShown],
  );
  const series = PAID_PROGRAMS.map((id) => ({ name: PROGRAMS[id].name, color: theme[id] }));

  // Staking and Curate publish a month once it is over, Proof of Humanity pays
  // live: the newest months can still be waiting for a program.
  const points = useMemo(() => {
    const newest = [stakingShown, curateShown, pohShown].map((months) =>
      months ? (Object.keys(months).sort().pop() ?? null) : null,
    );
    return timeline.map(({ label, amounts }) => {
      const waiting = PAID_PROGRAMS.filter((_, k) => {
        const last = newest[k];
        return last !== null && last < label;
      });
      return {
        label,
        values: amounts.map(toPnkNumber),
        partial: waiting.length > 0 || isRunningMonth(label),
        note: waiting.length > 0 ? `nothing from ${names(waiting)} yet` : isRunningMonth(label) ? "so far" : undefined,
      };
    });
  }, [timeline, stakingShown, curateShown, pohShown]);
  const unfinished = points.filter((point) => point.partial);

  const total = timeline.reduce((sum, { amounts }) => amounts.reduce((all, wei) => all + wei, sum), 0n);

  const asked = params.get("month");
  const picked = points.some((point) => point.label === asked) ? asked : null;
  const pick = (month: string | null) =>
    setParams(month === null || month === picked ? {} : { month }, { replace: true });

  // The headline is a month, the chosen one or the last that every program has
  // paid for. The total since 2021 is the last row of the program list, not
  // the headline: on its own it says little, as it mixes unrelated programs.
  const headline =
    points.find((point) => point.label === picked) ?? points.filter((point) => !point.partial).pop() ?? points[points.length - 1];
  const headlineWei = timeline.find(({ label }) => label === headline?.label)?.amounts.reduce((sum, wei) => sum + wei, 0n);

  return (
    <>
      <Top>
        <div>
          <h1>
            {loading || !headline
              ? "Paid by Kleros"
              : `Paid by Kleros for ${formatMonthLabel(headline.label)}${headline.partial ? ", so far" : ""}`}
          </h1>
          <Headline>
            {loading || headlineWei === undefined ? (
              <Waiting role="status" aria-label={loading ? "Loading the latest month" : "The latest month didn't load"} />
            ) : (
              formatPNKWhole(headlineWei)
            )}
            <small>PNK</small>
          </Headline>
          <Label style={{ marginTop: 8 }}>To jurors, curators and verified humans</Label>
        </div>
        <div>
          <h2>What was a wallet paid?</h2>
          <WalletSearch />
        </div>
      </Top>

      {!loading && missing.length > 0 && (
        <Notice tone="error" onRetry={() => missing.forEach((id) => programs[id].retry())}>
          <b>Some rewards are missing.</b> Not everything loaded from {names(missing)}, so the figures on this page may be too low.
        </Notice>
      )}

      <Panel>
        <PanelBody>
          <PanelHead>
            <h2>PNK paid each month</h2>
            <ChartLegend series={series} />
          </PanelHead>
          {loading ? (
            <div style={{ height: 280 }} role="status" aria-label="Loading the timeline" />
          ) : (
            <TimelineChart
              name="PNK paid by all programs"
              points={points}
              series={series}
              height={280}
              unit="PNK"
              selected={picked ?? undefined}
              onSelect={pick}
              action="show it for each program"
              selectOnTouch
              labelPeak
            />
          )}
          <Foot style={{ marginTop: 10, minHeight: 20 }}>
            {!loading && points.length > 0 && "Select a month to see what each program paid for it."}
            {unfinished.length > 0 &&
              ` Hatched: ${unfinished.length === 1 ? `${formatMonthLabel(unfinished[0].label)} is` : "these months are"} not complete yet.`}
          </Foot>
        </PanelBody>
      </Panel>

      <PanelHead style={{ alignItems: "center", minHeight: 40, margin: "36px 0 12px" }}>
        <h2>{picked === null ? "Programs" : `Programs in ${formatMonthLabel(picked)}`}</h2>
        {picked !== null && (
          <SecondaryButton type="button" onClick={() => pick(null)}>
            Latest months <CloseIcon size={14} />
          </SecondaryButton>
        )}
      </PanelHead>
      <Programs>
        {PAID_PROGRAMS.map((id) => (
          <PaidLine
            key={id}
            id={id}
            phase={programs[id].phase}
            months={programs[id].months}
            picked={picked}
            month={loading ? undefined : headline?.label}
          />
        ))}
        <ProgramLine program={PROGRAMS.agents} to={PROGRAMS.agents.path}>
          {/* Sample and test data stay on the program's own page, which says what they are. */}
          {AMBASSADOR_PROFILE.notice === undefined && agents.data && agents.data.totals.accepted > 0 ? (
            <>
              <Figure
                className="latest"
                value={agents.data.totals.accepted.toLocaleString()}
                caption={agents.data.totals.accepted === 1 ? "accepted entry" : "accepted entries"}
              />
              <Figure value={`${formatPNKWhole(agents.data.totals.earned)} PNK`} caption="earned" />
            </>
          ) : (
            <>
              <span />
              <span />
            </>
          )}
        </ProgramLine>
        {/* Left out when something didn't load: it would be too low. */}
        {missing.length === 0 && (
          <TotalRow>
            <span className="name">
              <h3>Total</h3>
              <Label as="span">Staking, Curate and Proof of Humanity</Label>
            </span>
            {loading || !headline || headlineWei === undefined ? (
              <Figure className="latest" value="…" caption="Loading" />
            ) : (
              <>
                <Figure
                  className="latest"
                  value={`${formatPNKWhole(headlineWei)} PNK`}
                  caption={`${formatMonthLabel(headline.label)}${isRunningMonth(headline.label) ? ", so far" : ""}`}
                />
                <Figure value={`${formatPNKWhole(total)} PNK`} caption={`since ${formatStart(timeline[0].label)}`} />
              </>
            )}
          </TotalRow>
        )}
      </Programs>
    </>
  );
}
