import { useEffect, useMemo, useRef, useState } from "react";
import styled, { useTheme } from "styled-components";

import { hexToRgba } from "components/charts/utils";
import { NARROW } from "styles/global";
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
  width: min(640px, calc(100vw - 32px));
  max-height: min(460px, 70dvh);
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
  grid-template-columns: 44px repeat(12, minmax(0, 1fr));
  gap: 4px;
  align-items: center;

  b {
    font-size: 13px;
    font-weight: 550;
    color: ${({ theme }) => theme.textSoft};
  }

  /* On phones a year is two rows of six, big enough to tap. */
  ${NARROW} {
    grid-template-columns: repeat(6, minmax(0, 1fr));

    b {
      grid-column: 1 / -1 !important;
      margin-top: 6px;
    }
  }
`;

const Cell = styled.button<{ $month: number; $span: number }>`
  grid-column: ${({ $month, $span }) => `${$month + 1} / span ${$span}`};
  height: 32px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  color: ${({ theme }) => theme.text};

  &:hover {
    box-shadow: 0 0 0 1.5px ${({ theme }) => theme.textFaint};
  }

  &[aria-current="true"] {
    font-weight: 650;
    box-shadow: 0 0 0 2px ${({ theme }) => theme.accent};
  }

  ${NARROW} {
    grid-column: ${({ $month, $span }) => `${(($month - 1) % 6) + 1} / span ${$span}`};
    height: 44px;
    font-size: 13px;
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
            {years.map(([year, yearLabels]) => [
              <b key={year} style={{ gridColumn: 1 }}>
                {year}
              </b>,
              ...yearLabels.map((label) => {
                const text = `${formatMonthLabel(label)}: ${formatPNKWhole(months[label])} PNK`;
                return (
                  <Cell
                    key={label}
                    type="button"
                    title={text}
                    aria-label={text}
                    aria-current={label === selected}
                    $month={Number(label.slice(5, 7))}
                    $span={monthsInLabel(label)}
                    // Light enough at its strongest for the month's name to stay readable.
                    style={{
                      background:
                        months[label] === 0n
                          ? theme.sunken
                          : hexToRgba(color, 0.08 + 0.34 * (toPnkNumber(months[label]) / max)),
                    }}
                    onClick={() => choose(label)}
                  >
                    {formatMonthLabel(label).replace(/ \d{4}$/, "")}
                  </Cell>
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
