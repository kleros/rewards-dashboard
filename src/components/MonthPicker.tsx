import { useEffect, useMemo, useRef, useState } from "react";
import styled, { useTheme } from "styled-components";

import { hexToRgba } from "components/charts/utils";
import { formatMonthLabel, formatPNKWhole, monthsInLabel, toPnkNumber } from "utils/format";
import type { MonthlyAmounts } from "utils/timeline";

import { IconButton, SecondaryButton } from "./Buttons";
import { CalendarIcon, ChevronDown, ChevronLeft, ChevronRight } from "./Icons";

const Wrap = styled.div`
  display: flex;
  gap: 6px;
`;

const Trigger = styled(SecondaryButton)<{ $active: boolean }>`
  ${({ $active, theme }) =>
    $active && `color: ${theme.accent}; border-color: ${theme.accent}; background: ${theme.accentSoft};`}
`;

// Placed against the bar the picker sits in, so it never leaves the page.
const Popover = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 40;
  width: min(500px, calc(100vw - 32px));
  max-height: 420px;
  overflow-y: auto;
  padding: 16px;
  border-radius: 14px;
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
  box-shadow: ${({ theme }) => theme.shadowRaised};
  animation: rise 0.15s ease;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: 40px repeat(12, minmax(0, 1fr));
  gap: 3px;
  align-items: center;
  font-size: 12px;
  color: ${({ theme }) => theme.textFaint};

  span {
    text-align: center;
  }

  b {
    font-weight: 600;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const Cell = styled.button<{ $shade: string }>`
  height: 28px;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  background: ${({ $shade }) => $shade};

  &:hover {
    box-shadow: 0 0 0 2px ${({ theme }) => theme.textFaint};
  }

  &[aria-current="true"] {
    box-shadow: 0 0 0 2px ${({ theme }) => theme.surface}, 0 0 0 4px ${({ theme }) => theme.accent};
  }
`;

const Hint = styled.p`
  margin-top: 12px;
  font-size: 12px;
  color: ${({ theme }) => theme.textFaint};
`;

interface MonthPickerProps {
  months: MonthlyAmounts;
  selected: string | null;
  color: string;
  onSelect: (label: string) => void;
}

// Every month at once, a year to a row, shaded by what was paid in it: a
// calendar to pick from that also shows the program's history. The arrows step
// to the month before or after the open one.
export default function MonthPicker({ months, selected, color, onSelect }: MonthPickerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const labels = useMemo(() => Object.keys(months).sort(), [months]);
  const years = useMemo(() => {
    const byYear = new Map<string, string[]>();
    for (const label of labels) {
      const year = label.slice(0, 4);
      byYear.set(year, [...(byYear.get(year) ?? []), label]);
    }
    return [...byYear].reverse();
  }, [labels]);
  const max = Math.max(...labels.map((label) => toPnkNumber(months[label])), 1);
  const index = selected === null ? -1 : labels.indexOf(selected);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function choose(label: string) {
    setOpen(false);
    trigger.current?.focus();
    onSelect(label);
  }

  return (
    <Wrap ref={wrap}>
      {selected !== null && (
        <IconButton
          type="button"
          aria-label="Previous month"
          disabled={index <= 0}
          onClick={() => onSelect(labels[index - 1])}
        >
          <ChevronLeft />
        </IconButton>
      )}
      <Trigger
        ref={trigger}
        type="button"
        $active={selected !== null}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(!open)}
      >
        <CalendarIcon />
        {selected === null ? "Pick a month" : formatMonthLabel(selected)}
        <ChevronDown size={14} />
      </Trigger>
      {selected !== null && (
        <IconButton
          type="button"
          aria-label="Next month"
          disabled={index < 0 || index >= labels.length - 1}
          onClick={() => onSelect(labels[index + 1])}
        >
          <ChevronRight />
        </IconButton>
      )}
      {open && (
        <Popover role="dialog" aria-label="Pick a month">
          <Grid>
            <span />
            {[..."JFMAMJJASOND"].map((initial, i) => (
              <span key={i}>{initial}</span>
            ))}
            {years.map(([year, yearLabels]) => [
              <b key={year} style={{ gridColumn: 1 }}>
                {year}
              </b>,
              ...yearLabels.map((label) => {
                const text = `${formatMonthLabel(label)}: ${formatPNKWhole(months[label])} PNK`;
                const month = Number(label.slice(5, 7));
                return (
                  <Cell
                    key={label}
                    type="button"
                    title={text}
                    aria-label={text}
                    aria-current={label === selected}
                    $shade={
                      months[label] === 0n
                        ? theme.sunken
                        : hexToRgba(color, 0.14 + 0.86 * Math.sqrt(toPnkNumber(months[label]) / max))
                    }
                    style={{ gridColumn: `${month + 1} / span ${monthsInLabel(label)}` }}
                    onClick={() => choose(label)}
                  />
                );
              }),
            ])}
          </Grid>
          <Hint>The stronger the color, the more PNK that month paid.</Hint>
        </Popover>
      )}
    </Wrap>
  );
}
