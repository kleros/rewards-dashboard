import { KeyboardEvent, useRef } from "react";
import styled from "styled-components";

const List = styled.div`
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  max-width: 100%;
  overflow-x: auto;
  border-radius: 12px;
  background: ${({ theme }) => theme.sunken};
`;

const Tab = styled.button`
  min-height: 34px;
  padding: 0 14px;
  border: none;
  border-radius: 9px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  color: ${({ theme }) => theme.textSoft};
  background: transparent;
  transition: color 0.15s ease;

  &:hover {
    color: ${({ theme }) => theme.text};
  }

  &[aria-selected="true"] {
    color: ${({ theme }) => theme.text};
    background: ${({ theme }) => (theme.name === "dark" ? theme.active : theme.surface)};
    box-shadow: 0 1px 3px rgba(28, 10, 62, 0.14);
  }
`;

interface TabsProps {
  label: string;
  tabs: { id: string; label: string }[];
  active: string | null; // null: what is open is not one of these
  onSelect: (id: string) => void;
}

export default function Tabs({ label, tabs, active, onSelect }: TabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const activeIndex = tabs.findIndex((tab) => tab.id === active);

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...(list.current?.querySelectorAll("button") ?? [])];
    const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const to = (from + step + tabs.length) % tabs.length;
    buttons[to]?.focus();
    onSelect(tabs[to].id);
  }

  return (
    <List ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab, i) => (
        <Tab
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === active}
          tabIndex={i === Math.max(0, activeIndex) ? 0 : -1}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </Tab>
      ))}
    </List>
  );
}
