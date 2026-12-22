import styled, { css } from "styled-components";

const base = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 14px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;

export const PrimaryButton = styled.button`
  ${base}
  border: 1px solid transparent;
  color: ${({ theme }) => theme.onAccent};
  background: ${({ theme }) => theme.accent};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.accentHover};
  }
`;

export const SecondaryButton = styled.button`
  ${base}
  border: 1px solid ${({ theme }) => theme.lineStrong};
  background: ${({ theme }) => theme.surface};
  color: ${({ theme }) => theme.text};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.hover};
    border-color: ${({ theme }) => theme.textFaint};
  }
`;

export const IconButton = styled(SecondaryButton)`
  width: 38px;
  padding: 0;
`;

export const LinkButton = styled.a`
  ${base}
  color: ${({ theme }) => theme.onAccent};
  background: ${({ theme }) => theme.accent};

  &:hover {
    text-decoration: none;
    background: ${({ theme }) => theme.accentHover};
  }
`;
