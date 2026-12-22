import { ReactNode, useEffect } from "react";
import styled, { useTheme } from "styled-components";

import { Program } from "consts/programs";
import { NARROW } from "styles/global";

import { Chip, Prose } from "./Panel";
import Solid from "./Solid";

const Wrap = styled.header`
  display: flex;
  align-items: flex-start;
  gap: 24px;
  margin-bottom: 28px;

  > svg {
    flex: none;
    margin-top: 2px;
    color: var(--program);
  }

  ${NARROW} {
    flex-direction: column;
    gap: 14px;
  }
`;

const Titles = styled.div`
  flex: 1;
  min-width: 0;
`;

const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-bottom: 10px;

  h1 {
    font-size: 32px;
  }

  ${Chip} {
    padding: 3px 10px;
    font-size: 13px;
    font-weight: 550;
    white-space: normal;
  }
`;

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === "Kleros Rewards" ? title : `${title} · Kleros Rewards`;
  }, [title]);
}

interface PageHeaderProps {
  program: Program;
  description: ReactNode;
  badge?: string; // "Running 4 years 1 month · 49 monthly distributions"
  actions?: ReactNode;
}

export default function PageHeader({ program, description, badge, actions }: PageHeaderProps) {
  const theme = useTheme();
  useTitle(program.title);
  return (
    <Wrap style={{ "--program": theme[program.id] } as React.CSSProperties}>
      <Solid kind={program.solid} size={56} strokeWidth={1.5} spin secondsPerTurn={40} />
      <Titles>
        <TitleRow>
          <h1>{program.title}</h1>
          {badge && <Chip>{badge}</Chip>}
        </TitleRow>
        <Prose style={{ maxWidth: "74ch" }}>{description}</Prose>
      </Titles>
      {actions}
    </Wrap>
  );
}
