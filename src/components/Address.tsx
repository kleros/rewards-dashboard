import { ReactNode, useState } from "react";
import styled from "styled-components";

import { shortAddress } from "utils/format";

import { CheckIcon, CopyIcon } from "./Icons";
import Identicon from "./Identicon";

export const Mono = styled.span`
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.93em;
  letter-spacing: -0.01em;
`;

const Row = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 9px;
  vertical-align: middle;
`;

const Button = styled.button`
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: none;
  cursor: pointer;
  color: ${({ theme }) => theme.textFaint};
  transition: color 0.15s ease, background 0.15s ease;

  /* A finger needs more than the icon. */
  &::after {
    content: "";
    position: absolute;
    inset: -8px;
  }

  &:hover {
    color: ${({ theme }) => theme.text};
    background: ${({ theme }) => theme.active};
  }
`;

export function CopyButton({ value, label = "Copy full address" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard unavailable (permissions/insecure context): the full value
      // is still reachable through its title tooltip.
    }
  }

  return (
    <Button type="button" onClick={copy} title={label} aria-label={copied ? "Copied" : label}>
      {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
    </Button>
  );
}

// An address as it reads in a table: its mark and its first and last digits.
export function AddressLabel({ address }: { address: string }): ReactNode {
  return (
    <Row>
      <Identicon address={address} />
      <Mono title={address}>{shortAddress(address)}</Mono>
    </Row>
  );
}
