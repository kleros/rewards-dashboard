import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import styled, { useTheme } from "styled-components";

import TimelineChart, { ChartLegend } from "components/charts/TimelineChart";
import { ArrowIcon } from "components/Icons";
import Notice from "components/Notice";
import { useTitle } from "components/PageHeader";
import { Label, Panel, PanelBody, PanelHead } from "components/Panel";
import Solid from "components/Solid";
import WalletSearch from "components/WalletSearch";
import { PAID_PROGRAMS, Program, PROGRAMS } from "consts/programs";
import { useAmbassadorEntries } from "hooks/useAmbassadorEntries";
import { usePohRewards } from "hooks/usePohRewards";
import { useCurateTotals, useStakingTotals } from "hooks/useProgramTotals";
import { formatMonthLabel, formatPNKWhole, toPnkNumber } from "utils/format";
import { Phase } from "utils/resource";
import { mergeTimelines, MonthlyAmounts } from "utils/timeline";

const Stage = styled.section`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 460px;
  margin-bottom: 20px;
  padding: 56px;
  border-radius: 24px;
  color: ${({ theme }) => theme.onStage};
  background: radial-gradient(
      ellipse 60% 110% at 84% 44%,
      ${({ theme }) => theme.stageGlow} 0%,
      transparent 72%
    ),
    ${({ theme }) => theme.stage};

  .solid {
    position: absolute;
    z-index: -1;
    top: 50%;
    right: -40px;
    width: 500px;
    height: 500px;
    transform: translateY(-50%);
    color: ${({ theme }) => theme.onStageSoft};
  }

  @media (max-width: 860px) {
    min-height: 0;
    padding: 32px 20px 24px;
    border-radius: 18px;

    .solid {
      top: -70px;
      right: -110px;
      width: 300px;
      height: 300px;
      opacity: 0.5;
      transform: none;
    }
  }
`;

const StageLabel = styled.p`
  font-size: 17px;
  color: ${({ theme }) => theme.onStageSoft};
`;

const Total = styled.h1`
  margin: 6px 0 14px;
  font-size: clamp(44px, 8.2vw, 104px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.045em;

  small {
    margin-left: 0.18em;
    font-size: 0.34em;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: ${({ theme }) => theme.onStageSoft};
  }
`;

const Waiting = styled.span`
  display: inline-block;
  width: 5.2em;
  height: 0.78em;
  border-radius: 0.14em;
  background: ${({ theme }) => theme.stageLine};
  animation: pulse 1.4s ease infinite;
`;

const StageText = styled.p`
  max-width: 50ch;
  margin-bottom: 32px;
  font-size: 17px;
  line-height: 1.5;
  color: ${({ theme }) => theme.onStageSoft};

  @media (max-width: 860px) {
    font-size: 16px;
    margin-bottom: 24px;
  }
`;

const Cards = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
    gap: 14px;
  }
`;

const Card = styled(Link)`
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 26px 28px;
  border-radius: 16px;
  color: ${({ theme }) => theme.text};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
  box-shadow: ${({ theme }) => theme.shadow};
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    text-decoration: none;
    border-color: ${({ theme }) => theme.lineStrong};
    box-shadow: ${({ theme }) => theme.shadowRaised};
  }

  > p {
    flex: 1;
    max-width: 52ch;
    margin: 12px 0 20px;
    color: ${({ theme }) => theme.textSoft};
  }

  @media (max-width: 760px) {
    padding: 20px;
  }
`;

const CardHead = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;

  h2 {
    font-size: 21px;
  }

  > div {
    flex: 1;
    min-width: 0;
  }

  > svg:last-child {
    color: ${({ theme }) => theme.textFaint};
    transition: transform 0.18s ease;
  }

  ${Card}:hover & > svg:last-child {
    color: ${({ theme }) => theme.accent};
    transform: translateX(3px);
  }
`;

const CardFigures = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  min-height: 62px;

  strong {
    display: block;
    font-size: 26px;
    font-weight: 660;
    line-height: 1.25;
    letter-spacing: -0.02em;

    small {
      margin-left: 6px;
      font-size: 14px;
      font-weight: 550;
      letter-spacing: 0;
      color: ${({ theme }) => theme.textFaint};
    }
  }

  span {
    font-size: 13px;
    color: ${({ theme }) => theme.textFaint};
  }

  > svg {
    flex: 0 1 200px;
    width: 0;
    min-width: 0;
  }
`;

// The shape of a program's months, beside its total. A picture only: the full
// chart, with its scale and values, is one click away.
function Sparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1);
  const width = 200 / values.length;
  return (
    <svg viewBox="0 0 200 48" height="48" preserveAspectRatio="none" aria-hidden="true">
      {values.map((value, i) => (
        <rect
          key={i}
          x={i * width}
          y={48 - (value / max) * 48}
          width={Math.min(14, width * 0.72)}
          height={(value / max) * 48}
          fill={color}
        />
      ))}
    </svg>
  );
}

interface ProgramCardProps {
  program: Program;
  phase: Phase;
  figure: string | null;
  unit: string;
  caption: string;
  values?: number[];
}

function ProgramCard({ program, phase, figure, unit, caption, values }: ProgramCardProps) {
  const theme = useTheme();
  const [hovered, setHovered] = useState(false);
  const color = theme[program.id];
  return (
    <Card to={program.path} onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
      <CardHead>
        <span style={{ color, display: "flex" }}>
          <Solid kind={program.solid} size={44} spin={hovered} secondsPerTurn={14} />
        </span>
        <div>
          <h2>{program.name}</h2>
          <Label>{program.audience}</Label>
        </div>
        <ArrowIcon size={18} />
      </CardHead>
      <p>{program.description}</p>
      <CardFigures>
        {figure !== null ? (
          <div>
            <strong>
              {figure}
              <small>{unit}</small>
            </strong>
            <span>{caption}</span>
          </div>
        ) : (
          <span>{phase === "error" ? "Its totals didn't load. The page itself may still work." : "Loading totals…"}</span>
        )}
        {values && values.length > 1 && <Sparkline values={values} color={color} />}
      </CardFigures>
    </Card>
  );
}

const add = (months: MonthlyAmounts): bigint => Object.values(months).reduce((sum, amount) => sum + amount, 0n);

export default function Home() {
  useTitle("Kleros Rewards");
  const theme = useTheme();
  const staking = useStakingTotals();
  const curate = useCurateTotals();
  const poh = usePohRewards();
  const agents = useAmbassadorEntries();

  const pohMonths = useMemo<MonthlyAmounts | null>(
    () => poh.data && Object.fromEntries(poh.data.months.map((month) => [month.label, month.total])),
    [poh.data]
  );
  const programs = {
    staking: { ...staking, months: staking.data },
    curate: { ...curate, months: curate.data },
    poh: { ...poh, months: pohMonths },
  };

  const loading = PAID_PROGRAMS.some((id) => programs[id].phase === "fetching");
  // What the total leaves out: a program, or part of one, that didn't load.
  const missing = PAID_PROGRAMS.filter((id) => programs[id].phase === "error" || programs[id].errors.length > 0);
  const shown = PAID_PROGRAMS.filter((id) => programs[id].phase === "done");
  const total = shown.reduce((sum, id) => sum + add(programs[id].months ?? {}), 0n);

  const timeline = useMemo(
    () => mergeTimelines([staking.data ?? {}, curate.data ?? {}, pohMonths ?? {}]),
    [staking.data, curate.data, pohMonths]
  );
  const series = PAID_PROGRAMS.map((id) => ({ name: PROGRAMS[id].name, color: theme[id] }));
  const latest = timeline[timeline.length - 1];

  return (
    <>
      <Stage>
        <Solid className="solid" kind="icosahedron" size="100%" strokeWidth={1.25} spin secondsPerTurn={90} />
        <StageLabel>Paid by Kleros to the people who make it work</StageLabel>
        <Total>
          {loading || shown.length === 0 ? (
            <Waiting role="status" aria-label={loading ? "Adding up the total" : "The total didn't load"} />
          ) : (
            formatPNKWhole(total)
          )}
          <small>PNK</small>
        </Total>
        <StageText>
          To jurors, curators and verified humans
          {timeline.length > 0 && !loading && <> since {timeline[0].label.slice(0, 4)}</>}. Look up a wallet to see
          everything it was paid.
        </StageText>
        <WalletSearch />
      </Stage>

      {!loading && missing.length > 0 && (
        <Notice
          tone="error"
          onRetry={() => missing.forEach((id) => programs[id].retry())}
        >
          <b>The total is missing some rewards.</b> Not everything loaded from{" "}
          {missing.map((id) => PROGRAMS[id].name).join(" and ")}.
        </Notice>
      )}

      <Panel>
        <PanelBody>
          <PanelHead>
            <div>
              <h2>PNK paid each month</h2>
              {!loading && latest && (
                <Label>
                  {formatMonthLabel(timeline[0].label)} to {formatMonthLabel(latest.label)}
                </Label>
              )}
            </div>
            <ChartLegend series={series} />
          </PanelHead>
          {loading ? (
            <div style={{ height: 300 }} role="status" aria-label="Loading the timeline" />
          ) : (
            <TimelineChart
              name="PNK paid by all programs"
              points={timeline.map(({ label, amounts }) => ({ label, values: amounts.map(toPnkNumber) }))}
              series={series}
              height={300}
              unit="PNK"
              labelPeak
            />
          )}
        </PanelBody>
      </Panel>

      <Cards>
        {PAID_PROGRAMS.map((id) => {
          const { phase, months } = programs[id];
          const axis = phase === "done" && months ? mergeTimelines([months]) : [];
          return (
            <ProgramCard
              key={id}
              program={PROGRAMS[id]}
              phase={phase}
              figure={axis.length > 0 && months ? formatPNKWhole(add(months)) : null}
              unit="PNK"
              caption={axis.length > 0 ? `Since ${formatMonthLabel(axis[0].label)}, on ${PROGRAMS[id].chains}` : ""}
              values={axis.map(({ amounts }) => toPnkNumber(amounts[0]))}
            />
          );
        })}
        <ProgramCard
          program={PROGRAMS.agents}
          phase={agents.phase}
          figure={agents.phase === "done" && agents.data ? agents.data.totals.accepted.toLocaleString() : null}
          unit={agents.data?.totals.accepted === 1 ? "accepted entry" : "accepted entries"}
          caption={agents.data ? `${formatPNKWhole(agents.data.totals.earned)} PNK earned, not part of the total above` : ""}
        />
      </Cards>
    </>
  );
}
