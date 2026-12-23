import { MouseEvent, ReactNode, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import styled from "styled-components";

import { PAGE_SIZE } from "consts/index";
import { useKept } from "hooks/useKept";
import { useMediaQuery } from "hooks/useMediaQuery";
import { useTableScroll } from "hooks/useTableScroll";
import { HEADER_HEIGHT, NARROW, NARROW_QUERY, TABLE_SCROLLS } from "styles/global";
import { CellValue, Row, layoutSpans, matchesSearch, sortRows, totalSecond } from "utils/table";

import Amount from "./Amount";
import { IconButton, SecondaryButton } from "./Buttons";
import { ChevronLeft, ChevronRight, SearchIcon } from "./Icons";
import { Muted } from "./Panel";

export type { CellValue, Row };

export interface Column {
  key: string;
  label: string;
  align?: "left" | "right";
  render?: (row: Row) => ReactNode;
  // Drawn after the first column's content, outside its link (a copy button).
  extra?: (row: Row) => ReactNode;
  // How many columns this column's cell covers in a row (default 1): the
  // columns it covers draw no cell of their own in that row.
  span?: (row: Row) => number;
  // The same for the footer: this column's footer entry covers that many
  // columns, and the footer entries of the columns it covers are not drawn.
  footerSpan?: number;
}

const Controls = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-bottom: 14px;
`;

export const SearchField = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 260px;
  max-width: 380px;
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  color: ${({ theme }) => theme.textFaint};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.lineStrong};
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus-within {
    border-color: ${({ theme }) => theme.accent};
    box-shadow: 0 0 0 3px ${({ theme }) => theme.accent}26;
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    outline: none;
    background: none;
    font-size: 14px;
    color: ${({ theme }) => theme.text};

    &::placeholder {
      color: ${({ theme }) => theme.textFaint};
      opacity: 1;
    }
  }

  ${NARROW} {
    flex-basis: 100%;
    max-width: none;

    input {
      font-size: 16px;
    }
  }
`;

const Card = styled.div`
  border-radius: 14px;
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.line};
`;

// Wide screens let the page scroll so the header row can stick under the app
// bar; narrower ones scroll the table sideways and keep its first column in place.
const Scroll = styled.div`
  ${TABLE_SCROLLS} {
    overflow-x: auto;
    overscroll-behavior-x: contain;
    border-radius: 13px;
  }

  /* On a phone a swipe ends at the edge of a column, never halfway a number:
     useTableScroll turns that on once it knows the widths. */
  ${NARROW} {
    scroll-padding-left: var(--pinned, 0px);

    thead th:not(:first-child) {
      scroll-snap-align: start;
    }
  }
`;

// A shadow on each side that has more columns: at the right edge, and where
// they disappear under the first column.
const Edge = styled.div`
  position: relative;

  &::before, &::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 5;
    width: 14px;
    pointer-events: none;
    --shade: ${({ theme }) => (theme.name === "dark" ? "rgba(0,0,0,.5)" : "rgba(29,25,38,.13)")};
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  &::before {
    left: var(--pinned, 0px);
    background: linear-gradient(to right, var(--shade), transparent);
  }

  &::after {
    right: 0;
    border-radius: 0 13px 13px 0;
    background: linear-gradient(to left, var(--shade), transparent);
  }

  &[data-before="true"]::before {
    opacity: 0.6;
  }

  &[data-after="true"]::after {
    opacity: 1;
  }
`;

// The headings again, for a table that scrolls sideways: its own header row
// cannot stick to the page. Shown once that row is under the app bar.
const FloatingHead = styled.div`
  display: none;

  ${TABLE_SCROLLS} {
    position: sticky;
    top: ${HEADER_HEIGHT}px;
    z-index: 4;
    display: block;
    height: var(--head, 44px);
    margin-bottom: calc(var(--head, 44px) * -1);
    overflow: hidden;
    visibility: hidden;
    font-size: 13px;
    font-weight: 550;
    color: ${({ theme }) => theme.textFaint};
    background: ${({ theme }) => theme.surface};
    border-bottom: 1px solid ${({ theme }) => theme.lineStrong};

    &[data-shown="true"] {
      visibility: visible;
    }

    > div {
      display: flex;
      height: 100%;
      transform: translateX(calc(var(--scrolled, 0px) * -1));
    }

    span {
      flex: none;
      padding: 0 16px;
      white-space: nowrap;
    }

    span[data-align="right"] {
      text-align: right;
    }

    span:first-child {
      position: relative;
      z-index: 1;
      padding-left: 20px;
      transform: translateX(var(--scrolled, 0px));
      background: ${({ theme }) => theme.surface};
      box-shadow: 1px 0 0 ${({ theme }) => theme.line};
    }

    span:last-child {
      padding-right: 20px;
    }
  }

  ${NARROW} {
    span, span:last-child {
      padding: 0 10px;
      white-space: normal;
    }

    span:first-child {
      padding-left: 14px;
    }
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
  font-variant-numeric: tabular-nums;

  th, td {
    padding: 0 16px;
    text-align: left;
    white-space: nowrap;
  }

  th[data-align="right"], td[data-align="right"] {
    text-align: right;
  }

  th {
    height: 44px;
    font-size: 13px;
    font-weight: 550;
    color: ${({ theme }) => theme.textFaint};
    background: ${({ theme }) => theme.surface};
    border-bottom: 1px solid ${({ theme }) => theme.line};
  }

  thead th {
    position: sticky;
    top: ${HEADER_HEIGHT}px;
    z-index: 2;
  }

  tr > :first-child { padding-left: 20px; }
  tr > :last-child { padding-right: 20px; }

  thead th:first-child { border-top-left-radius: 13px; }
  thead th:last-child { border-top-right-radius: 13px; }

  td {
    height: 40px;
    border-bottom: 1px solid ${({ theme }) => theme.line};
    transition: background 0.1s ease;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr[data-href] {
    cursor: pointer;
  }

  tbody tr:hover td {
    background: ${({ theme }) => theme.hover};
  }

  tbody:last-child tr:last-child td:first-child { border-bottom-left-radius: 13px; }
  tbody:last-child tr:last-child td:last-child { border-bottom-right-radius: 13px; }

  tfoot td {
    height: 50px;
    font-weight: 650;
    border-top: 1px solid ${({ theme }) => theme.lineStrong};
    border-bottom: none;

    &:first-child {
      font-weight: 550;
      color: ${({ theme }) => theme.textSoft};
    }
  }

  ${NARROW} {
    th, td {
      padding: 0 10px;
    }

    /* A long heading takes two lines, so its column is no wider than its numbers. */
    th {
      padding-block: 9px;
      white-space: normal;
    }

    td {
      height: 44px;
    }

    tr > :first-child { padding-left: 14px; }
    tr > :last-child { padding-right: 10px; }

    tfoot td {
      font-size: 13px;
    }
  }

  ${TABLE_SCROLLS} {
    thead th {
      top: 0;
    }

    tr > :first-child {
      position: sticky;
      left: 0;
      z-index: 1;
      background: ${({ theme }) => theme.surface};
      box-shadow: 1px 0 0 ${({ theme }) => theme.line};
    }

    /* Above the other headings, which pass under it. */
    thead th:first-child {
      z-index: 3;
    }

    tbody tr:hover > :first-child {
      background: ${({ theme }) => theme.hover};
    }

    /* "All 70 distributions" wraps instead of widening the column. */
    tfoot td:first-child {
      padding-block: 8px;
      line-height: 1.25;
      white-space: normal;
    }
  }
`;

const SortButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 100%;
  border: none;
  background: none;
  font-weight: inherit;
  text-align: inherit;
  color: inherit;
  cursor: pointer;

  /* The arrow goes on the inside, so the label lines up with its numbers. */
  [data-align="right"] > & {
    flex-direction: row-reverse;
  }

  ${NARROW} {
    line-height: 1.2;
  }

  &:hover, &[data-active="true"] {
    color: ${({ theme }) => theme.text};
  }

  svg {
    flex: none;
    opacity: 0;
    transition: opacity 0.12s ease;
  }

  &:hover svg {
    opacity: 0.5;
  }

  &[data-active="true"] svg {
    opacity: 1;
  }
`;

const RowLink = styled(Link)`
  font-weight: 550;
  color: ${({ theme }) => theme.text};

  tr:hover & {
    color: ${({ theme }) => theme.accent};
    text-decoration: none;
  }
`;

const FirstCell = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

// The smallest phones need this room for the numbers. The row leads to the
// wallet, whose page copies the address too.
const Extra = styled.span`
  display: inline-flex;

  @media (max-width: 380px) {
    display: none;
  }
`;

const Empty = styled.div`
  padding: 44px 20px;
  text-align: center;
  white-space: normal;
  color: ${({ theme }) => theme.textSoft};

  /* In the middle of what shows, not of all the columns. */
  ${TABLE_SCROLLS} {
    position: sticky;
    left: 0;
    width: var(--view, 100%);
  }
`;

const Pager = styled.nav`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px 10px 20px;
  border-top: 1px solid ${({ theme }) => theme.line};
  font-size: 13px;
  color: ${({ theme }) => theme.textSoft};
  font-variant-numeric: tabular-nums;

  > div {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  > div > span {
    padding: 0 8px;
  }
`;

const Aside = styled.div`
  margin-left: auto;
`;

// Whole columns give no hint that there are more, so a phone gets one.
const MoreColumns = styled.button`
  display: none;

  ${NARROW} {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    margin-left: auto;
    padding: 6px 0;
    border: none;
    background: none;
    font-size: 13px;
    font-weight: 550;
    color: ${({ theme }) => theme.accent};
    cursor: pointer;

    /* Keeps its place at the last column, so the table stays where it is. */
    &[data-shown="false"] {
      visibility: hidden;
    }
  }
`;

function SortArrow({ ascending }: { ascending: boolean }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d={ascending ? "M5 8.5v-7M2 4.5l3-3 3 3" : "M5 1.5v7M2 5.5l3 3 3-3"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface RewardsTableProps {
  caption: string; // names the table for assistive technology
  columns: Column[];
  rows: Row[];
  searchPlaceholder?: string;
  noun?: [singular: string, plural: string];
  // Where a row leads. Its first cell is the link; the rest of the row follows it.
  rowHref?: (row: Row) => string;
  // What the search looks in, when it is more than the first column's value.
  searchText?: (row: Row) => string;
  defaultSortKey?: string;
  // Show this many rows with a button for the rest, in place of pages.
  preview?: number;
  // Optional all-rows totals row, one cell per column (pre-formatted).
  footer?: ReactNode[];
  // Optional legend or action shown right of the row count.
  aside?: ReactNode;
  empty?: ReactNode; // shown when there are no rows at all
  // Controlled search. Pages remount this table per view (key) to reset sort
  // and pagination, which would also wipe the typed search: hold the search in
  // the page and pass it here so it survives.
  search?: string;
  onSearchChange?: (query: string) => void;
}

export default function RewardsTable({
  caption,
  columns: givenColumns,
  rows,
  searchPlaceholder = "Search",
  noun = ["address", "addresses"],
  rowHref,
  searchText,
  defaultSortKey,
  preview,
  footer: givenFooter,
  aside,
  empty = "Nothing here yet.",
  search: controlledSearch,
  onSearchChange,
}: RewardsTableProps) {
  const navigate = useNavigate();
  const narrow = useMediaQuery(NARROW_QUERY);
  const lastKey = givenColumns[givenColumns.length - 1].key;
  const [sortKey, setSortKey] = useKept(`${caption} sort`, defaultSortKey ?? lastKey);
  const [sortAsc, setSortAsc] = useKept(`${caption} order`, false);
  const [internalSearch, setInternalSearch] = useKept(`${caption} search`, "");
  const search = controlledSearch ?? internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;
  const [all, setAll] = useKept(`${caption} all`, false);
  const [page, setPage] = useKept(`${caption} page`, 0);

  // The last column is the total. On a phone it moves next to the first, so the
  // number people came for shows without scrolling sideways.
  const columns = narrow ? totalSecond(givenColumns) : givenColumns;
  const footer = narrow && givenFooter ? totalSecond(givenFooter) : givenFooter;

  const searchKey = columns[0].key;
  const filtered = useMemo(
    () => rows.filter((row) => matchesSearch(search, searchText ? searchText(row) : String(row[searchKey] ?? ""))),
    [rows, search, searchKey, searchText]
  );
  const sorted = useMemo(() => sortRows(filtered, sortKey, sortAsc), [filtered, sortKey, sortAsc]);

  // Back to the first page when what is listed changes, but not when it first shows.
  const listed = useRef([rows, search, sortKey, sortAsc]);
  useEffect(() => {
    const now = [rows, search, sortKey, sortAsc];
    if (now.some((value, i) => value !== listed.current[i])) setPage(0);
    listed.current = now;
  }, [rows, search, sortKey, sortAsc, setPage]);

  // A search shows all it found.
  const pageSize = preview === undefined ? PAGE_SIZE : all || search.trim() !== "" ? Infinity : preview;
  const totalPages = preview === undefined ? Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)) : 1;
  const safePage = Math.min(page, totalPages - 1);
  const first = safePage * PAGE_SIZE;
  const pageRows = useMemo(() => sorted.slice(first, first + pageSize), [sorted, first, pageSize]);
  const { edge, scroller, before, after, widths, headHidden, next } = useTableScroll(narrow, pageRows);

  function handleSort(key: string) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      // Text columns start ascending, numeric columns start with the largest amounts.
      setSortAsc(key === searchKey);
    }
  }

  function followRow(event: MouseEvent, href: string) {
    // Links and buttons in the row do their own thing, and so does selecting text.
    if ((event.target as Element).closest("a, button") || window.getSelection()?.toString()) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank");
    else navigate(href);
  }

  const cell = (col: Column, row: Row) => {
    const value = row[col.key];
    return col.render ? col.render(row) : typeof value === "bigint" ? <Amount wei={value} /> : value;
  };

  const heading = (col: Column, copy = false) => (
    <SortButton
      type="button"
      tabIndex={copy ? -1 : undefined}
      data-active={sortKey === col.key}
      onClick={() => handleSort(col.key)}
    >
      {col.label}
      <SortArrow ascending={sortKey === col.key ? sortAsc : col.key === searchKey} />
    </SortButton>
  );

  return (
    <div>
      <Controls>
        <SearchField>
          <SearchIcon />
          <input
            type="search"
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </SearchField>
        <Muted role="status">
          {filtered.length.toLocaleString()} {filtered.length === 1 ? noun[0] : noun[1]}
        </Muted>
        {aside && <Aside>{aside}</Aside>}
        {(before || after) && (
          <MoreColumns type="button" data-shown={after && pageRows.length > 0} onClick={next}>
            More columns <ChevronRight size={14} />
          </MoreColumns>
        )}
      </Controls>
      <Card>
        <Edge ref={edge} data-before={before} data-after={after}>
        <FloatingHead aria-hidden="true" data-shown={headHidden && widths.length === columns.length}>
          <div>
            {columns.map((col, c) => (
              <span key={col.key} data-align={col.align} style={{ width: widths[c] }}>
                {heading(col, true)}
              </span>
            ))}
          </div>
        </FloatingHead>
        <Scroll ref={scroller}>
          <Table aria-label={caption}>
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    data-align={col.align}
                    aria-sort={sortKey === col.key ? (sortAsc ? "ascending" : "descending") : undefined}
                  >
                    {heading(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} style={{ padding: 0 }}>
                    <Empty>{rows.length === 0 ? empty : `No ${noun[1]} match “${search.trim()}”.`}</Empty>
                  </td>
                </tr>
              ) : (
                pageRows.map((row, i) => {
                  const href = rowHref?.(row);
                  return (
                    <tr key={i} data-href={href} onClick={href ? (event) => followRow(event, href) : undefined}>
                      {layoutSpans(columns.length, (c) => columns[c].span?.(row)).map(([c, span]) => {
                        const col = columns[c];
                        return (
                          <td key={col.key} colSpan={span > 1 ? span : undefined} data-align={col.align}>
                            {c === 0 ? (
                              <FirstCell>
                                {href ? <RowLink to={href}>{cell(col, row)}</RowLink> : cell(col, row)}
                                {col.extra && <Extra>{col.extra(row)}</Extra>}
                              </FirstCell>
                            ) : (
                              cell(col, row)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
            {footer && pageRows.length > 0 && (
              <tfoot>
                <tr>
                  {layoutSpans(footer.length, (c) => columns[c]?.footerSpan).map(([c, span]) => (
                    <td key={columns[c]?.key ?? c} colSpan={span > 1 ? span : undefined} data-align={columns[c]?.align}>
                      {footer[c]}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </Table>
        </Scroll>
        </Edge>
        {preview !== undefined && pageRows.length < sorted.length && (
          <Pager as="div">
            <SecondaryButton type="button" onClick={() => setAll(true)}>
              Show all {sorted.length.toLocaleString()} {noun[1]}
            </SecondaryButton>
          </Pager>
        )}
        {totalPages > 1 && (
          <Pager aria-label="Table pages">
            <span>
              {(first + 1).toLocaleString()} to {Math.min(first + PAGE_SIZE, sorted.length).toLocaleString()} of{" "}
              {sorted.length.toLocaleString()}
            </span>
            <div>
              <IconButton type="button" aria-label="Previous page" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
                <ChevronLeft />
              </IconButton>
              <span>
                {safePage + 1} / {totalPages}
              </span>
              <IconButton
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage(safePage + 1)}
              >
                <ChevronRight />
              </IconButton>
            </div>
          </Pager>
        )}
      </Card>
    </div>
  );
}
