import { ReactNode } from "react";
import styled from "styled-components";

import TimelineChart, { ChartLegend, TimelinePoint, TimelineSeries } from "components/charts/TimelineChart";
import { Headline, Label, Meter, Panel, PanelBody, PanelHead, Prose } from "components/Panel";
import { formatMonthLabel, formatPNKWhole, formatStart } from "utils/format";

// The overview every program page opens with: the latest payout beside the
// monthly timeline. The table follows it, and the supporting facts come last.

const Top = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2.1fr);
  gap: 24px 44px;

  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Latest = styled(Prose)`
  margin: 12px 0;
`;

// "6% less than Oct 2026", for a payout next to the one before it.
export function change(now: number, before: number, beforeLabel: string): string {
  const percent = before > 0 ? Math.round((now / before - 1) * 100) : null;
  if (percent === null) return "";
  const month = formatMonthLabel(beforeLabel);
  return percent === 0 ? `, about the same as ${month}` : `, ${Math.abs(percent)}% ${percent > 0 ? "more" : "less"} than ${month}`;
}

export const NOT_LOADED = "didn't load";

interface TimelineProps {
  points: TimelinePoint[];
  series: TimelineSeries[];
  title: string;
  onSelect: (month: string) => void;
}

const range = (points: TimelinePoint[]) =>
  `${formatStart(points[0].label)} to ${formatMonthLabel(points[points.length - 1].label)}`;

interface OverviewProps extends TimelineProps {
  label: string;
  value: string; // PNK
  latest: ReactNode;
  note: ReactNode;
}

export function Overview({ label, value, latest, note, points, series, title, onSelect }: OverviewProps) {
  return (
    <Panel>
      <PanelBody>
        <Top>
          <div>
            <Label>{label}</Label>
            <Headline>
              {value}
              <small>PNK</small>
            </Headline>
            <Latest>{latest}</Latest>
            <Prose>{note}</Prose>
          </div>
          <div>
            <PanelHead style={{ marginBottom: 4 }}>
              <Label>
                {title}, {range(points)}
              </Label>
              {series.length > 1 && <ChartLegend series={series} />}
            </PanelHead>
            <TimelineChart name={title} points={points} series={series} height={230} unit="PNK" onSelect={onSelect} labelPeak />
          </div>
        </Top>
      </PanelBody>
    </Panel>
  );
}

// The same timeline, small, above an open month: it shows where the month sits
// in the program's history and moves to any other one.
export function MonthStrip({ points, series, title, selected, onSelect }: TimelineProps & { selected: string }) {
  return (
    <Panel>
      <PanelBody style={{ paddingTop: 20, paddingBottom: 14 }}>
        <PanelHead style={{ marginBottom: 0 }}>
          <Label>
            {title}, {range(points)}
          </Label>
          {series.length > 1 && <ChartLegend series={series} />}
        </PanelHead>
        <TimelineChart
          name={title}
          points={points}
          series={series}
          height={132}
          unit="PNK"
          selected={selected}
          onSelect={onSelect}
        />
      </PanelBody>
    </Panel>
  );
}

interface SupplyFactProps {
  totalWei: bigint;
  supplyPct: number;
  supplyWei: bigint;
  duration: string | null;
  color: string;
}

export function SupplyFact({ totalWei, supplyPct, supplyWei, duration, color }: SupplyFactProps) {
  return (
    <div>
      <dt>Paid to date</dt>
      <dd>
        {formatPNKWhole(totalWei)}
        <small>PNK</small>
      </dd>
      <dd>
        <Meter $pct={supplyPct} $color={color} />
        About {supplyPct}% of the {formatPNKWhole(supplyWei)} PNK total supply
        {duration !== null && <>, over {duration}</>}.
      </dd>
    </div>
  );
}

