import styled from "styled-components";

import { ArrowIcon, SearchIcon } from "./Icons";
import { useOpenSearch } from "./SearchContext";

const Field = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  max-width: 520px;
  height: 52px;
  padding: 0 18px;
  border-radius: 13px;
  text-align: left;
  font-size: 15px;
  cursor: text;
  color: ${({ theme }) => theme.textFaint};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.lineStrong};
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.textFaint};
  }

  span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  svg:last-child {
    color: ${({ theme }) => theme.accent};
  }
`;

// The way into the wallet search: it opens the search menu, which finds a
// wallet by any part of its address.
export default function WalletSearch({ query = "" }: { query?: string }) {
  const openSearch = useOpenSearch();
  return (
    <Field type="button" onClick={() => openSearch(query)}>
      <SearchIcon />
      <span>{query ? `Search for “${query}”` : "Any part of a wallet address"}</span>
      <ArrowIcon size={16} />
    </Field>
  );
}
