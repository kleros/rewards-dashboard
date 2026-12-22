import styled from "styled-components";

import { hexToRgba } from "components/charts/utils";
import { NARROW } from "styles/global";
import { formatPNK, toPnkNumber } from "utils/format";

import Amount from "./Amount";

// In-table data marks for the month-by-month tables: a single-hue heat wash
// behind per-entry averages, and a proportional bar beside the month total.

export const HeatVal = styled.span<{ $bg: string }>`
  display: inline-block;
  padding: 2px 8px;
  margin-right: -8px;
  border-radius: 5px;
  background: ${({ $bg }) => $bg};
`;

const BAR_MAX_WIDTH = 72;

const Wrap = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  font-weight: 650;

  i {
    flex: none;
    width: ${BAR_MAX_WIDTH}px;
  }

  i::before {
    content: "";
    display: block;
    width: var(--share);
    min-width: 2px;
    height: 8px;
    border-radius: 0 4px 4px 0;
    background: var(--color);
  }

  /* As wide as the largest amount, so every bar starts at the same place. */
  span {
    min-width: var(--amount);
  }

  ${NARROW} {
    i {
      display: none;
    }

    span {
      min-width: 0;
    }
  }
`;

export function BarAmount({ wei, max, color }: { wei: bigint; max: bigint; color: string }) {
  const share = max > 0n ? (toPnkNumber(wei) / toPnkNumber(max)) * 100 : 0;
  return (
    <Wrap
      style={
        {
          "--share": `${share.toFixed(1)}%`,
          "--color": color,
          "--amount": `${formatPNK(max).length * 0.62}em`,
        } as React.CSSProperties
      }
    >
      <i />
      <span>
        <Amount wei={wei} />
      </span>
    </Wrap>
  );
}

export interface HeatScaleFn {
  at: (value: number) => string;
  atT: (t: number) => string; // normalized 0..1, for the ramp legend
}

// Sequential single-hue scale, light -> dark via alpha over the surface. The
// 0.6 exponent stretches the low end so early months don't all read as blank.
export function makeHeat(min: number, max: number, hex: string): HeatScaleFn {
  const range = max - min;
  const atT = (t: number) => hexToRgba(hex, 0.05 + Math.pow(Math.min(1, Math.max(0, t)), 0.6) * 0.33);
  return {
    atT,
    at: (value) => atT(range > 0 ? (value - min) / range : 0),
  };
}
