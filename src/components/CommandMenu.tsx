import { KeyboardEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled, { useTheme } from "styled-components";

import { PAID_PROGRAMS, PROGRAM_LIST, PROGRAMS } from "consts/programs";
import { PaidWallet, usePaidWallets } from "hooks/usePaidWallets";
import { usePohRewards } from "hooks/usePohRewards";
import { useCurateTotals, useStakingTotals } from "hooks/useProgramTotals";
import { NARROW } from "styles/global";
import { isAddress, recentWallets, walletPath } from "utils/address";
import { coversMonth, formatMonthLabel, formatPNKWhole, parseMonth } from "utils/format";
import { Mark, matchWallets } from "utils/walletMatch";

import { HomeIcon, SearchIcon } from "./Icons";
import Identicon from "./Identicon";
import Solid from "./Solid";

const ROW = 48;
const LIST_HEIGHT = ROW * 8;
const OVERSCAN = 4;

const Dialog = styled.dialog`
  width: min(600px, calc(100vw - 32px));
  margin: 12vh auto auto;
  border-radius: 16px;
  overflow: hidden;
  color: ${({ theme }) => theme.text};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
  box-shadow: ${({ theme }) => theme.shadowRaised};

  &[open] {
    animation: rise 0.18s ease;
  }

  ${NARROW} {
    margin-top: 16px;
  }
`;

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 20px;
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

const List = styled.div`
  position: relative;
  max-height: min(${LIST_HEIGHT}px, 60dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
`;

const Item = styled.div`
  position: absolute;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  gap: 12px;
  height: ${ROW}px;
  padding: 0 12px;
  border-radius: 10px;
  cursor: pointer;

  &[aria-selected="true"] {
    background: ${({ theme }) => theme.active};
  }

  > svg {
    flex: none;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const Hint = styled.span`
  display: flex;
  gap: 6px;
  margin-left: auto;
  white-space: nowrap;
  font-size: 13px;
  color: ${({ theme }) => theme.textFaint};
`;

const Digits = styled.span`
  font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.35;
  color: ${({ theme }) => theme.textSoft};

  mark {
    font-weight: 600;
    color: ${({ theme }) => theme.accent};
    background: none;
  }

  /* 42 characters don't fit a phone: two even lines of 21. */
  ${NARROW} {
    max-width: 21ch;
    word-break: break-all;
  }
`;

const Status = styled.p`
  padding: 11px 20px;
  font-size: 13px;
  color: ${({ theme }) => theme.textFaint};
  border-top: 1px solid ${({ theme }) => theme.line};

  &:first-of-type:nth-child(2) {
    border-top: none;
  }
`;

function MarkedAddress({ address, marks }: { address: string; marks: Mark[] }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [from, to] of marks) {
    parts.push(address.slice(at, from), <mark key={from}>{address.slice(from, to)}</mark>);
    at = to;
  }
  return (
    <Digits>
      {parts}
      {address.slice(at)}
    </Digits>
  );
}

// Which programs paid a wallet, as their marks.
function PaidBy({ programs }: Pick<PaidWallet, "programs">) {
  const theme = useTheme();
  const names = programs.map((id) => PROGRAMS[id].name).join(", ");
  return (
    <Hint role="img" aria-label={`Paid by ${names}`} title={`Paid by ${names}`}>
      {programs.map((id) => (
        <span key={id} style={{ display: "flex", color: theme[id] }}>
          <Solid kind={PROGRAMS[id].solid} size={18} strokeWidth={1.2} />
        </span>
      ))}
    </Hint>
  );
}

interface Entry {
  to: string;
  content: () => ReactNode; // only the entries on screen are drawn
}

interface CommandMenuProps {
  open: boolean;
  initialQuery: string;
  onClose: () => void;
}

// One search for everything: a wallet by any part of its address, a month of a
// program, or a page. Every match is listed; the list only draws what shows.
export default function CommandMenu({ open, initialQuery, onClose }: CommandMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);

  const text = query.trim().toLowerCase();
  const month = parseMonth(text);
  const { wallets, loading, incomplete } = usePaidWallets(open);
  const staking = useStakingTotals(open && month !== null);
  const curate = useCurateTotals(open && month !== null);
  const poh = usePohRewards(open);

  function search(next: string) {
    setQuery(next);
    setActive(0);
    setScrollTop(0);
    if (list.current) list.current.scrollTop = 0;
  }

  useEffect(() => {
    if (open) {
      search(initialQuery);
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [open, initialQuery]);

  const matches = useMemo(() => (open ? matchWallets(text, wallets) : null), [open, text, wallets]);

  const entries = useMemo<Entry[]>(() => {
    if (!open) return [];
    const walletEntry = (address: string, marks: Mark[], hint: ReactNode): Entry => ({
      to: walletPath(address),
      content: () => (
        <>
          <Identicon address={address} size={20} />
          <MarkedAddress address={address} marks={marks} />
          {hint}
        </>
      ),
    });

    const pages = [
      { to: "/", name: "Overview", hint: "All programs", icon: <HomeIcon size={20} /> },
      ...PROGRAM_LIST.map((program) => ({
        to: program.path,
        name: program.title,
        hint: program.audience,
        icon: <Solid kind={program.solid} size={20} strokeWidth={1.2} />,
      })),
    ].filter(({ name, hint }) => `${name} ${hint}`.toLowerCase().includes(text));

    const months: Record<string, bigint>[] = [
      staking.data ?? {},
      curate.data ?? {},
      Object.fromEntries((poh.data?.months ?? []).map(({ label, total }) => [label, total])),
    ];
    const monthEntries = PAID_PROGRAMS.flatMap((id, i) => {
      const label = month && Object.keys(months[i]).find((candidate) => coversMonth(candidate, month));
      if (!label) return [];
      const { name, path, solid } = PROGRAMS[id];
      return [
        {
          to: `${path}?month=${encodeURIComponent(label)}`,
          name: `${name}, ${formatMonthLabel(label)}`,
          hint: `${formatPNKWhole(months[i][label])} PNK`,
          icon: <Solid kind={solid} size={20} strokeWidth={1.2} />,
        },
      ];
    });

    const found = matches ?? [];
    return [
      ...(text === "" ? recentWallets().map((address) => walletEntry(address, [], <Hint>Recent</Hint>)) : []),
      ...[...monthEntries, ...pages].map(({ to, name, hint, icon }): Entry => ({
        to,
        content: () => (
          <>
            {icon}
            <span>{name}</span>
            <Hint>{hint}</Hint>
          </>
        ),
      })),
      // A full address always opens, whether or not it is known to have been paid.
      ...(isAddress(text) && found.length === 0 ? [walletEntry(text, [], <Hint>Open</Hint>)] : []),
      ...found.map(({ wallet, marks }) => walletEntry(wallet.address, marks, <PaidBy programs={wallet.programs} />)),
    ];
  }, [open, text, month, matches, staking.data, curate.data, poh.data]);

  function choose(index: number) {
    const entry = entries[index];
    if (!entry) return;
    // Cleared here too: reopened at once, the menu never counts as closed.
    search("");
    onClose();
    navigate(entry.to);
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      if (entries.length === 0) return;
      const next =
        Math.abs(step) === 1
          ? (active + step + entries.length) % entries.length
          : Math.max(0, Math.min(entries.length - 1, active + step));
      setActive(next);
      const box = list.current;
      if (!box) return;
      const top = 8 + next * ROW;
      if (top < box.scrollTop + 8) box.scrollTop = top - 8;
      else if (top + ROW > box.scrollTop + box.clientHeight - 8) box.scrollTop = top + ROW + 8 - box.clientHeight;
      setScrollTop(box.scrollTop);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(active);
    }
  }

  const from = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN);
  const to = Math.min(entries.length, Math.ceil((scrollTop + LIST_HEIGHT) / ROW) + OVERSCAN);

  const status = (() => {
    if (matches === null) {
      if (text === "") return "Search by any part of an address, or a month like Oct 2025.";
      if (entries.length > 0) return null;
      return text.startsWith("0x")
        ? "An address only has the digits 0 to 9 and the letters a to f."
        : "Nothing by that name. Try part of a wallet address, or a month like Oct 2025.";
    }
    const count = `${matches.length.toLocaleString()} paid wallet${matches.length === 1 ? "" : "s"} contain${matches.length === 1 ? "s" : ""} “${query.trim()}”`;
    if (loading) return matches.length > 0 ? `${count} so far…` : "Looking through every paid wallet…";
    if (incomplete.length > 0) {
      return `${count}. Not every wallet paid by ${incomplete.map((id) => PROGRAMS[id].name).join(" and ")} could be loaded.`;
    }
    return matches.length === 0 ? `No wallet paid by Kleros contains “${query.trim()}”.` : `${count}.`;
  })();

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
          onChange={(event) => search(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Any part of a wallet address, a month or a page"
          aria-label="Search wallets, months and pages"
          role="combobox"
          aria-expanded={entries.length > 0}
          aria-controls={listId}
          aria-activedescendant={entries.length > 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </Field>
      <List
        ref={list}
        id={listId}
        role="listbox"
        aria-label="Results"
        tabIndex={-1}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        <div role="presentation" style={{ height: entries.length > 0 ? entries.length * ROW + 16 : 0 }}>
          {entries.slice(from, to).map((entry, k) => {
            const i = from + k;
            return (
              <Item
                key={`${i} ${entry.to}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                aria-posinset={i + 1}
                aria-setsize={entries.length}
                style={{ top: 8 + i * ROW }}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(i)}
              >
                {entry.content()}
              </Item>
            );
          })}
        </div>
      </List>
      <Status role="status" hidden={!status}>
        {status}
      </Status>
    </Dialog>
  );
}
