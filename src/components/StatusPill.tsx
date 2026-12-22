import { ReactNode } from "react";
import styled from "styled-components";

import { CheckIcon, ClockIcon, CloseIcon, FlagIcon, MinusIcon } from "./Icons";

export type Tone = "success" | "warning" | "error" | "info" | "muted";

const Pill = styled.span<{ $tone: Tone }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px 2px 7px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  color: ${({ theme, $tone }) => ($tone === "muted" ? theme.textSoft : theme[$tone])};
  background: ${({ theme, $tone }) => ($tone === "muted" ? theme.sunken : theme[`${$tone}Wash`])};
`;

const ICON = { success: CheckIcon, warning: ClockIcon, error: CloseIcon, info: FlagIcon, muted: MinusIcon };

// A state, told by its word and its icon as well as its color.
export default function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const Icon = ICON[tone];
  return (
    <Pill $tone={tone}>
      <Icon size={12} />
      {children}
    </Pill>
  );
}
