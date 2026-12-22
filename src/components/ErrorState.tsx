import styled from "styled-components";

import { PrimaryButton } from "./Buttons";
import { Panel } from "./Panel";

const Wrap = styled(Panel)`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 40px 28px;

  h2 {
    font-size: 20px;
  }

  p {
    max-width: 60ch;
    color: ${({ theme }) => theme.textSoft};
    overflow-wrap: anywhere;
  }
`;

interface ErrorStateProps {
  title?: string;
  message?: string;
  action?: string;
  onRetry: () => void;
}

export default function ErrorState({ title = "The reward data didn't load", message, action = "Try again", onRetry }: ErrorStateProps) {
  return (
    <Wrap role="alert">
      <h2>{title}</h2>
      {message && <p>{message}</p>}
      <PrimaryButton type="button" onClick={onRetry}>
        {action}
      </PrimaryButton>
    </Wrap>
  );
}
