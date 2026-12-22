import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { PROGRAM_LIST } from "consts/programs";
import { isAddress, recentWallets, walletPath } from "utils/address";
import { shortAddress } from "utils/format";

import { Mono } from "./Address";
import { HomeIcon, SearchIcon } from "./Icons";
import Identicon from "./Identicon";
import Solid from "./Solid";

const Dialog = styled.dialog`
  width: min(560px, calc(100vw - 32px));
  margin: 14vh auto auto;
  border-radius: 16px;
  overflow: hidden;
  color: ${({ theme }) => theme.text};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
  box-shadow: ${({ theme }) => theme.shadowRaised};

  &[open] {
    animation: rise 0.18s ease;
  }
`;

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 18px;
  color: ${({ theme }) => theme.textFaint};
  border-bottom: 1px solid ${({ theme }) => theme.line};

  input {
    flex: 1;
    min-width: 0;
    height: 56px;
    font-size: 16px;
    border: none;
    outline: none;
    background: none;
    color: ${({ theme }) => theme.text};

    &::placeholder {
      color: ${({ theme }) => theme.textFaint};
      opacity: 1;
    }
  }
`;

const List = styled.ul`
  list-style: none;
  padding: 8px;
  max-height: 380px;
  overflow-y: auto;
`;

const Item = styled.li<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 10px;
  cursor: pointer;
  background: ${({ theme, $active }) => ($active ? theme.active : "transparent")};

  > span:last-child:not(:nth-child(2)) {
    margin-left: auto;
    font-size: 13px;
    color: ${({ theme }) => theme.textFaint};
  }

  svg {
    color: ${({ theme }) => theme.accent};
  }
`;

const Empty = styled.p`
  padding: 20px 18px 24px;
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
`;

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
}

export default function CommandMenu({ open, onClose }: CommandMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [open]);

  const items = useMemo(() => {
    const text = query.trim();
    if (isAddress(text)) {
      return [
        {
          to: walletPath(text),
          icon: <Identicon address={text.toLowerCase()} size={20} />,
          label: <Mono>{shortAddress(text)}</Mono>,
          hint: "Open this wallet",
        },
      ];
    }
    const pages = [
      { to: "/", icon: <HomeIcon size={20} />, name: "Overview", hint: "All programs" },
      ...PROGRAM_LIST.map((program) => ({
        to: program.path,
        icon: <Solid kind={program.solid} size={20} strokeWidth={1.2} />,
        name: program.title,
        hint: program.audience,
      })),
    ];
    const wallets = open
      ? recentWallets().map((address) => ({
          to: walletPath(address),
          icon: <Identicon address={address} size={20} />,
          name: address,
          hint: "Recent wallet",
        }))
      : [];
    const needle = text.toLowerCase();
    return [...wallets, ...pages]
      .filter((item) => `${item.name} ${item.hint}`.toLowerCase().includes(needle))
      .map((item) => ({ ...item, label: isAddress(item.name) ? <Mono>{shortAddress(item.name)}</Mono> : item.name }));
  }, [query, open]);

  function choose(index: number) {
    const item = items[index];
    if (!item) return;
    // Cleared here too: reopened at once, the menu never counts as closed.
    setQuery("");
    setActive(0);
    onClose();
    navigate(item.to);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (items.length > 0) setActive((i) => (i + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(active);
    }
  }

  return (
    <Dialog
      ref={dialog}
      aria-label="Search"
      // The event comes late: by then the menu may have been opened again.
      onClose={() => !dialog.current?.open && onClose()}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <Field>
        <SearchIcon />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Paste a wallet address, or go to a page"
          aria-label="Paste a wallet address, or go to a page"
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listId}
          aria-activedescendant={items.length > 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </Field>
      <List id={listId} role="listbox" aria-label="Results">
        {items.map((item, i) => (
          <Item
            key={item.to}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            $active={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}
          >
            {item.icon}
            <span>{item.label}</span>
            <span>{item.hint}</span>
          </Item>
        ))}
      </List>
      {items.length === 0 && (
        <Empty>
          {query.trim().startsWith("0x")
            ? "Keep going: a full address is 0x followed by 40 characters."
            : "Nothing by that name. Paste a full wallet address to see its rewards."}
        </Empty>
      )}
    </Dialog>
  );
}
