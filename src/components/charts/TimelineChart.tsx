import { KeyboardEvent, PointerEvent, useEffect, useId, useMemo, useState } from "react";
import styled, { useTheme } from "styled-components";

import { formatMonthLabel } from "utils/format";

import { columnPath, fmtCompact, fmtWhole, isYearTick, niceTicks, useMeasuredWidth, yearOf } from "./utils";

export interface TimelineSeries {
  name: string;
  color: string;
}

export interface TimelinePoint {
  label: string; // "YYYY-MM" (or the odd combined bucket)
  values: (number | null)[]; // one per series; null = unknown for that month, drawn as a gap
  note?: string; // beside the month in the readout, e.g. "684 entries"
  partial?: boolean; // the month is not complete yet: drawn hatched
  display?: string; // for a single series, what to print for its value, e.g. "331+"
}

interface TimelineChartProps {
  name: string; // what the chart shows, for assistive technology
  points: TimelinePoint[]; // ascending in time
  series: TimelineSeries[];
  kind?: "column" | "line";
  height?: number;
  unit?: string;
  format?: (value: number) => string;
  selected?: string; // the open month: it keeps its color while the others dim
  onSelect?: (label: string) => void;
  action?: string; // what selecting a month does, for assistive technology
  selectOnTouch?: boolean; // a tap selects too: only where that keeps the reader on the page
  labelPeak?: boolean;
  labelLast?: boolean;
}

const PAD = { top: 22, right: 8, bottom: 26, left: 40 };
const LAST_LABEL_ROOM = 48;
const TIP_WIDTH = 208;

const Frame = styled.div<{ $clickable: boolean }>`
  position: relative;
  width: 100%;
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};
  touch-action: pan-y;
  border-radius: 8px;

  svg {
    display: block;
    overflow: visible;
  }

  text {
    font-size: 11px;
    fill: ${({ theme }) => theme.textFaint};
    font-variant-numeric: tabular-nums;
  }

  text.value {
    font-weight: 650;
    fill: ${({ theme }) => theme.text};
    paint-order: stroke;
    stroke: ${({ theme }) => theme.surface};
    stroke-width: 5px;
    stroke-linejoin: round;
  }

  .column {
    transition: opacity 0.15s ease;
  }
`;

const Tip = styled.div`
  position: absolute;
  top: -8px;
  z-index: 5;
  width: ${TIP_WIDTH}px;
  padding: 10px 12px;
  pointer-events: none;
  border-radius: 10px;
  border: 1px solid ${({ theme }) => theme.line};
  background: ${({ theme }) => theme.surface};
  box-shadow: ${({ theme }) => theme.shadowRaised};
  font-size: 12px;
  line-height: 1.7;
  color: ${({ theme }) => theme.textSoft};
`;

const TipTitle = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 2px;

  b {
    font-weight: 650;
    color: ${({ theme }) => theme.text};
    white-space: nowrap;
  }

  span {
    text-align: right;
    line-height: 1.35;
    padding-top: 2px;
  }
`;

const TipRow = styled.div<{ $total?: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 12px;
  ${({ $total, theme }) => $total && `margin-top: 4px; padding-top: 4px; border-top: 1px solid ${theme.line};`}

  b {
    font-weight: 650;
    color: ${({ theme }) => theme.text};
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  i {
    display: inline-block;
    width: 10px;
    height: 3px;
    margin-right: 7px;
    vertical-align: middle;
    border-radius: 2px;
  }
`;

export const Legend = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  list-style: none;
  font-size: 13px;
  color: ${({ theme }) => theme.textSoft};

  li {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
`;

export function ChartLegend({ series }: { series: TimelineSeries[] }) {
  return (
    <Legend>
      {series.map((s) => (
        <li key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </Legend>
  );
}

const totalOf = (point: TimelinePoint): number | null =>
  point.values.every((value) => value === null) ? null : point.values.reduce<number>((sum, v) => sum + (v ?? 0), 0);

// A monthly series as stacked columns or a line. The whole chart is one tab
// stop: arrow keys walk the months (and are read out), Enter opens the month.
export default function TimelineChart({
  name,
  points,
  series,
  kind = "column",
  height = 260,
  unit = "",
  format = fmtWhole,
  selected,
  onSelect,
  action = "open a month",
  selectOnTouch = false,
  labelPeak = false,
  labelLast = false,
}: TimelineChartProps) {
  const theme = useTheme();
  const [ref, width] = useMeasuredWidth();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();

  // A tapped month stays read out until the next tap somewhere else.
  useEffect(() => {
    if (active === null) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [active, ref]);

  const totals = useMemo(() => points.map(totalOf), [points]);
  const { max, ticks } = useMemo(
    () => niceTicks(Math.max(...totals.map((total) => total ?? 0), 0), height < 180 ? 2 : 4),
    [totals, height],
  );
  if (points.length === 0) return null;

  const right = PAD.right + (labelLast ? LAST_LABEL_ROOM : 0);
  const innerWidth = Math.max(0, width - PAD.left - right);
  const innerHeight = height - PAD.top - PAD.bottom;
  const band = innerWidth / points.length;
  const barWidth = Math.max(1.5, Math.min(24, band - Math.max(1, Math.min(4, band * 0.3))));
  const y = (value: number) => PAD.top + innerHeight - (value / max) * innerHeight;
  const centerX = (i: number) => PAD.left + i * band + band / 2;

  const withUnit = (value: string) => (unit ? `${value} ${unit}` : value);
  const valueText = (i: number) =>
    points[i].display ?? (totals[i] === null ? "unknown" : withUnit(format(totals[i] ?? 0)));

  const selectedIndex = selected === undefined ? -1 : points.findIndex((point) => point.label === selected);
  const peak = totals.reduce<number>((best, total, i) => ((total ?? -1) > (totals[best] ?? -1) ? i : best), 0);
  const last = totals.reduce<number>((found, total, i) => (total === null ? found : i), -1);

  // A month is openable when something was paid in it.
  const open = (i: number | null) => {
    if (i !== null && onSelect && (totals[i] ?? 0) > 0) onSelect(points[i].label);
  };

  function pointAt(event: PointerEvent<HTMLDivElement>): number {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    return Math.max(0, Math.min(points.length - 1, Math.floor(x / band)));
  }

  function onKeyDown(event: KeyboardEvent) {
    const from = active ?? (selectedIndex >= 0 ? selectedIndex : points.length - 1);
    const to = {
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      PageUp: from + 12,
      PageDown: from - 12,
      Home: 0,
      End: points.length - 1,
    }[event.key];
    if (to !== undefined) {
      event.preventDefault();
      setActive(Math.max(0, Math.min(points.length - 1, to)));
    } else if (event.key === "Enter") open(active);
    else if (event.key === "Escape") setActive(null);
  }

  const opacity = (i: number) => {
    if (active !== null) return i === active || i === selectedIndex ? 1 : 0.45;
    return selectedIndex >= 0 && i !== selectedIndex ? 0.35 : 1;
  };

  const selectedX = Math.min(width - right - 26, Math.max(PAD.left + 26, centerX(Math.max(0, selectedIndex))));

  const current = active ?? (selectedIndex >= 0 ? selectedIndex : points.length - 1);
  const readout = (i: number) => {
    const parts =
      series.length > 1 && totals[i] !== null
        ? series.map((s, k) => `${s.name} ${format(points[i].values[k] ?? 0)}`)
        : [];
    return [
      formatMonthLabel(points[i].label),
      ...parts,
      `${series.length > 1 ? "total " : ""}${valueText(i)}`,
      ...(points[i].note ? [points[i].note] : []),
    ].join(", ");
  };

  // Short timelines name their months; long ones name the years. Either way the
  // labels thin out on narrow charts instead of colliding.
  const byMonth = points.length <= 18;
  const yearStep = Math.max(1, Math.ceil(40 / Math.max(1, band * 12)));
  const monthStep = Math.max(1, Math.ceil(36 / Math.max(1, band)));
  const axisLabel = (label: string, i: number): string | null => {
    if (byMonth) {
      if ((points.length - 1 - i) % monthStep !== 0) return null;
      const [month, ...rest] = formatMonthLabel(label).split(" ");
      return i < monthStep || month === "Jan" ? [month, ...rest].join(" ") : month;
    }
    const years = Number(yearOf(label)) - Number(yearOf(points[0].label));
    return isYearTick(label, i) && years % yearStep === 0 ? yearOf(label) : null;
  };

  return (
    <Frame
      ref={ref}
      $clickable={!!onSelect}
      style={{ height }}
      tabIndex={0}
      role="slider"
      aria-label={`${name}, by month${onSelect ? `. Press Enter to ${action}` : ""}`}
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={current + 1}
      aria-valuetext={readout(current)}
      onKeyDown={onKeyDown}
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(current)}
      onBlur={() => setActive(null)}
      onPointerMove={(event) => setActive(pointAt(event))}
      onPointerDown={(event) => setActive(pointAt(event))}
      onPointerLeave={(event) => event.pointerType !== "touch" && setActive(null)}
      // Columns are too thin to aim at with a finger: touch reads, and the month picker opens.
      onClick={(event) =>
        (selectOnTouch || (event.nativeEvent as globalThis.PointerEvent).pointerType !== "touch") && open(active)
      }
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            {series.map((s, k) => (
              <pattern
                key={s.name}
                id={`${id}-${k}`}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="5" height="5" fill={s.color} opacity="0.25" />
                <rect width="2" height="5" fill={s.color} />
              </pattern>
            ))}
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - right} y1={y(tick)} y2={y(tick)} stroke={theme.chartGrid} />
              <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">
                {fmtCompact(tick)}
              </text>
            </g>
          ))}

          {kind === "column" &&
            points.map((point, i) => {
              const x = centerX(i) - barWidth / 2;
              const segments = point.values
                .map((value, k) => ({
                  value: value ?? 0,
                  series: series[k],
                  fill: point.partial ? `url(#${id}-${k})` : series[k].color,
                }))
                .filter((segment) => segment.value > 0);
              let sum = 0;
              return (
                <g
                  key={point.label}
                  className="column"
                  style={{ opacity: opacity(i) }}
                >
                  {segments.map((segment, k) => {
                    const bottom = y(sum);
                    sum += segment.value;
                    // A 2px gap in the surface color separates stacked segments. One
                    // too thin to give up 2px keeps a 1px line and stays on the axis.
                    const isTop = k === segments.length - 1;
                    const top = Math.min(bottom - 1, y(sum) + (isTop ? 0 : 2));
                    return (
                      <path
                        key={segment.series.name}
                        d={columnPath(x, top, barWidth, bottom - top, isTop ? 3 : 0)}
                        fill={segment.fill}
                      />
                    );
                  })}
                </g>
              );
            })}

          {kind === "line" && (
            <>
              {active !== null && (
                <line
                  x1={centerX(active)}
                  x2={centerX(active)}
                  y1={PAD.top}
                  y2={PAD.top + innerHeight}
                  stroke={theme.lineStrong}
                />
              )}
              {/* The line breaks at unknown months instead of bridging them. */}
              <path
                d={totals
                  .map((total, i) =>
                    total === null
                      ? ""
                      : `${i === 0 || totals[i - 1] === null ? "M" : "L"}${centerX(i).toFixed(1)} ${y(total).toFixed(1)}`,
                  )
                  .join(" ")}
                fill="none"
                stroke={series[0].color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {[...new Set([last, active ?? last])].map(
                (i) =>
                  i >= 0 &&
                  totals[i] !== null && (
                    <circle
                      key={i}
                      cx={centerX(i)}
                      cy={y(totals[i] ?? 0)}
                      r={4.5}
                      fill={series[0].color}
                      stroke={theme.surface}
                      strokeWidth={2}
                    />
                  ),
              )}
            </>
          )}

          {labelPeak && active === null && selectedIndex < 0 && (totals[peak] ?? 0) > 0 && (
            <text className="value" x={centerX(peak)} y={y(totals[peak] ?? 0) - 7} textAnchor="middle">
              {fmtCompact(totals[peak] ?? 0)}
            </text>
          )}
          {labelLast && last >= 0 && (
            <text className="value" x={centerX(last) + barWidth / 2 + 8} y={y(totals[last] ?? 0) + 4}>
              {points[last].display ?? format(totals[last] ?? 0)}
            </text>
          )}

          <line
            x1={PAD.left}
            x2={width - right}
            y1={PAD.top + innerHeight}
            y2={PAD.top + innerHeight}
            stroke={theme.lineStrong}
          />
          {points.map((point, i) => {
            // The selected month's own label takes the place of those under it.
            if (selectedIndex >= 0 && Math.abs(centerX(i) - selectedX) < 62) return null;
            const text = axisLabel(point.label, i);
            // The first year hangs from the start of the axis, so it can't be cut off.
            const hangs = i === 0 && !byMonth;
            return (
              text && (
                <text
                  key={point.label}
                  x={centerX(i) - (hangs ? band / 2 : 0)}
                  y={height - 7}
                  textAnchor={hangs ? "start" : "middle"}
                >
                  {text}
                </text>
              )
            );
          })}
          {selectedIndex >= 0 && (
            <text className="value" x={selectedX} y={height - 7} textAnchor="middle">
              {formatMonthLabel(points[selectedIndex].label)}
            </text>
          )}
        </svg>
      )}
      {active !== null && width > 0 && (
        <Tip
          style={{
            left:
              centerX(active) + 16 + TIP_WIDTH <= width
                ? centerX(active) + 16
                : Math.max(0, centerX(active) - 16 - TIP_WIDTH),
          }}
        >
          <TipTitle>
            <b>{formatMonthLabel(points[active].label)}</b>
            {points[active].note && <span>{points[active].note}</span>}
          </TipTitle>
          {series.map((s, k) =>
            series.length > 1 && !(points[active].values[k] ?? 0) ? null : (
              <TipRow key={s.name}>
                <span>
                  <i style={{ background: s.color }} />
                  {s.name}
                </span>
                <b>{series.length > 1 ? format(points[active].values[k] ?? 0) : valueText(active)}</b>
              </TipRow>
            ),
          )}
          {series.length > 1 && (
            <TipRow $total>
              <span>Total</span>
              <b>{valueText(active)}</b>
            </TipRow>
          )}
        </Tip>
      )}
    </Frame>
  );
}
