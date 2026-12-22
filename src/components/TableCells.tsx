import styled from "styled-components";

import { NARROW } from "styles/global";
import { formatPNK, toPnkNumber } from "utils/format";

import Amount from "./Amount";

// The one data mark in the month tables: a proportional bar beside the total.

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
    height: 6px;
    border-radius: 0 3px 3px 0;
    background: var(--color);
    opacity: 0.6;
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
