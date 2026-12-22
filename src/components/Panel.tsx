import styled from "styled-components";

import { NARROW } from "styles/global";

// The building blocks every page is made of.

export const Panel = styled.section`
  margin-bottom: 20px;
  border-radius: 16px;
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
  box-shadow: ${({ theme }) => theme.shadow};
`;

export const PanelBody = styled.div`
  padding: 28px;

  ${NARROW} {
    padding: 20px 16px;
  }
`;

export const PanelHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: 16px;

  h2 {
    font-size: 18px;
  }
`;

export const Label = styled.div`
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
`;

export const Muted = styled.span`
  font-size: 13px;
  color: ${({ theme }) => theme.textFaint};
`;

// Running text under or beside a figure; <b> marks the numbers in it.
export const Prose = styled.div`
  max-width: 62ch;
  font-size: 15px;
  line-height: 1.6;
  color: ${({ theme }) => theme.textSoft};
  text-wrap: pretty;

  b, strong {
    font-weight: 600;
    color: ${({ theme }) => theme.text};
  }
`;

// The one large number of a page.
export const Headline = styled.div`
  margin-top: 4px;
  font-size: clamp(40px, 5.4vw, 64px);
  font-weight: 680;
  line-height: 1.05;
  letter-spacing: -0.035em;

  small {
    margin-left: 0.22em;
    font-size: 0.4em;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: ${({ theme }) => theme.textFaint};
  }
`;

// A row of supporting figures, divided by hairlines.
export const Facts = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 1px;
  overflow: hidden;
  border-radius: 0 0 15px 15px;
  background: ${({ theme }) => theme.line};
  border-top: 1px solid ${({ theme }) => theme.line};

  > div {
    padding: 20px 28px 22px;
    background: ${({ theme }) => theme.surface};
  }

  dt {
    font-size: 14px;
    color: ${({ theme }) => theme.textSoft};
  }

  dd {
    font-size: 13px;
    line-height: 1.5;
    color: ${({ theme }) => theme.textFaint};
  }

  dd:first-of-type {
    margin: 2px 0 4px;
    font-size: 26px;
    font-weight: 650;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: ${({ theme }) => theme.text};

    small {
      margin-left: 6px;
      font-size: 14px;
      font-weight: 550;
      letter-spacing: 0;
      color: ${({ theme }) => theme.textFaint};
    }
  }

  ${NARROW} {
    grid-template-columns: 1fr;

    > div {
      padding: 16px;
    }
  }
`;

export const Chip = styled.span`
  display: inline-block;
  padding: 1px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  color: ${({ theme }) => theme.textSoft};
  background: ${({ theme }) => theme.sunken};
`;

export const Meter = styled.div<{ $pct: number; $color: string }>`
  height: 6px;
  margin: 8px 0 6px;
  overflow: hidden;
  border-radius: 3px;
  background: ${({ $color }) => $color}2e;

  &::before {
    content: "";
    display: block;
    width: ${({ $pct }) => Math.min(100, $pct)}%;
    min-width: 6px;
    height: 100%;
    border-radius: 3px;
    background: ${({ $color }) => $color};
  }
`;

export const Pair = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px 40px;
  margin-top: 24px;

  figure {
    min-width: 0;
  }

  figcaption {
    margin-bottom: 8px;
    font-size: 14px;
    font-weight: 600;

    span {
      display: block;
      font-size: 13px;
      font-weight: 400;
      color: ${({ theme }) => theme.textFaint};
    }
  }

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
`;

export const Foot = styled.p`
  max-width: 80ch;
  margin-top: 16px;
  font-size: 13px;
  color: ${({ theme }) => theme.textFaint};
`;
