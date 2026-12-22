import { FormEvent, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { isAddress, walletPath } from "utils/address";

import { ArrowIcon, SearchIcon } from "./Icons";

const Form = styled.form`
  width: 100%;
  max-width: 560px;
`;

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 6px 6px 16px;
  border-radius: 14px;
  background: ${({ theme }) => theme.surface};
  color: ${({ theme }) => theme.textFaint};
  border: 1px solid ${({ theme }) => theme.lineStrong};
  transition: box-shadow 0.15s ease;

  &:focus-within {
    box-shadow: 0 0 0 3px ${({ theme }) => theme.accent}55;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 40px;
    border: none;
    outline: none;
    background: none;
    color: ${({ theme }) => theme.text};
    font-size: 16px;
    text-overflow: ellipsis;

    &::placeholder {
      color: ${({ theme }) => theme.textFaint};
      opacity: 1;
    }
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 40px;
    padding: 0 16px;
    border: none;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 650;
    cursor: pointer;
    color: ${({ theme }) => theme.onAccent};
    background: ${({ theme }) => theme.accent};

    &:hover {
      background: ${({ theme }) => theme.accentHover};
    }
  }
`;

const Message = styled.p`
  min-height: 22px;
  margin-top: 8px;
  font-size: 13px;

  &:empty {
    display: none;
  }
`;

interface WalletSearchProps {
  hint?: string;
  autoFocus?: boolean;
}

export default function WalletSearch({ hint = "", autoFocus }: WalletSearchProps) {
  const navigate = useNavigate();
  const id = useId();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isAddress(value)) navigate(walletPath(value));
    else setInvalid(true);
  }

  return (
    <Form onSubmit={submit} noValidate>
      <Field>
        <SearchIcon />
        <input
          type="search"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
          placeholder="Paste a wallet address (0x…)"
          aria-label="Wallet address"
          aria-invalid={invalid}
          aria-describedby={id}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button type="submit">
          Look up <ArrowIcon size={14} />
        </button>
      </Field>
      <Message id={id} role={invalid ? "alert" : undefined}>
        {invalid ? "That isn't a full address. It should be 0x followed by 40 characters." : hint}
      </Message>
    </Form>
  );
}
