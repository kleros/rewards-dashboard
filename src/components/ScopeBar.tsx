import { ReactNode } from "react";
import styled from "styled-components";

import type { Scope } from "hooks/useScope";
import { HEADER_HEIGHT, NARROW } from "styles/global";
import { formatMonthLabel } from "utils/format";
import type { MonthlyAmounts } from "utils/timeline";

import MonthPicker from "./MonthPicker";
import Tabs from "./Tabs";

const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 44px 0 20px;
  scroll-margin-top: ${HEADER_HEIGHT + 20}px;

  h2 {
    margin-right: auto;
    font-size: 22px;
  }

  ${NARROW} {
    margin-top: 32px;

    h2 {
      width: 100%;
    }
  }
`;

interface ScopeBarProps {
  scope: Scope;
  months: MonthlyAmounts;
  color: string;
  onOpen: (scope: Scope) => void;
  actions?: ReactNode;
}

const TITLE = { months: "Month by month", recipients: "Everyone who was paid" };

export default function ScopeBar({ scope, months, color, onOpen, actions }: ScopeBarProps) {
  return (
    <Wrap>
      <h2>{scope.view === "month" ? `Paid for ${formatMonthLabel(scope.month)}` : TITLE[scope.view]}</h2>
      <Tabs
        label="View"
        tabs={[
          { id: "months", label: "Months" },
          { id: "recipients", label: "Recipients" },
        ]}
        active={scope.view === "month" ? null : scope.view}
        onSelect={(view) => onOpen({ view: view as "months" | "recipients" })}
      />
      <MonthPicker
        months={months}
        selected={scope.view === "month" ? scope.month : null}
        color={color}
        onSelect={(month) => onOpen({ view: "month", month })}
      />
      {actions}
    </Wrap>
  );
}
