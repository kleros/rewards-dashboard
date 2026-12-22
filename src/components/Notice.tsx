import { ReactNode } from "react";
import styled from "styled-components";

import { SecondaryButton } from "./Buttons";

const Wrap = styled.div<{ $tone: "error" | "warning" }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
  margin-bottom: 20px;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 14px;
  color: ${({ theme, $tone }) => theme[$tone]};
  background: ${({ theme, $tone }) => theme[`${$tone}Wash`]};
`;

interface NoticeProps {
  tone?: "error" | "warning";
  onRetry?: () => void;
  children: ReactNode;
}

// Something the reader should know about the figures below it.
export default function Notice({ tone = "warning", onRetry, children }: NoticeProps) {
  return (
    <Wrap $tone={tone} role={tone === "error" ? "alert" : undefined}>
      <span>{children}</span>
      {onRetry && (
        <SecondaryButton type="button" onClick={onRetry}>
          Retry
        </SecondaryButton>
      )}
    </Wrap>
  );
}
