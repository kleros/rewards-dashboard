import { Fragment, memo, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import styled, { useTheme } from "styled-components";

import { CopyButton, Mono } from "components/Address";
import Amount from "components/Amount";
import { LinkButton, SecondaryButton } from "components/Buttons";
import TimelineChart, { ChartLegend } from "components/charts/TimelineChart";
import { ChevronRight, DownloadIcon, ExternalIcon } from "components/Icons";
import Notice from "components/Notice";
import { useTitle } from "components/PageHeader";
import { Headline, Label, Muted, Panel, PanelBody, PanelHead } from "components/Panel";
import ProgramLogo from "components/ProgramLogo";
import TagAddress from "components/TagAddress";
import WalletSearch from "components/WalletSearch";
import { COURT_URL } from "consts/index";
import { PAID_PROGRAMS, PaidProgramId, PROGRAMS } from "consts/programs";
import { useCurateRewards } from "hooks/useCurateRewards";
import { useSnapshotWallets } from "hooks/usePaidWallets";
import { usePohRewards } from "hooks/usePohRewards";
import { UnclaimedState, useUnclaimedStaking } from "hooks/useUnclaimedStaking";
import { useStakingRewards } from "hooks/useStakingRewards";
import { NARROW } from "styles/global";
import { isAddress, rememberWallet } from "utils/address";
import {
  downloadBlob,
  formatMonthLabel,
  formatPNK,
  formatPNKWhole,
  formatStart,
  shortAddress,
  toCsv,
  toPnkNumber,
} from "utils/format";
import type { ProgressState } from "utils/fetchSnapshots";
import type { Phase } from "utils/resource";
import { mergeTimelines } from "utils/timeline";
import {
  curateWallet,
  monthlyAmounts,
  pohWallet,
  stakingWallet,
  walletCsv,
  WalletLine,
  WalletMonth,
  WalletProgram,
} from "utils/wallet";

const Identity = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 18px;
  margin-bottom: 24px;

  h1 {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }

  > div {
    flex: 1;
    min-width: 0;
  }

  p {
    display: flex;
    gap: 16px;
    margin-top: 2px;
    font-size: 14px;
  }

  ${NARROW} {
    h1 {
      font-size: 17px;
    }
  }
`;

const Split = styled.dl`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin: 28px 0;
  overflow: hidden;
  border-radius: 12px;
  background: ${({ theme }) => theme.line};
  border: 1px solid ${({ theme }) => theme.line};

  > div {
    position: relative;
    padding: 16px 20px;
    background: ${({ theme }) => theme.surface};
  }

  dt {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: ${({ theme }) => theme.textSoft};
  }

  dt i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }

  dd {
    font-size: 13px;
    color: ${({ theme }) => theme.textFaint};
  }

  dd:first-of-type {
    font-size: 22px;
    font-weight: 650;
    letter-spacing: -0.02em;
    color: ${({ theme }) => theme.text};
  }

  ${NARROW} {
    grid-template-columns: 1fr;

    > div {
      padding: 12px 16px;
    }
  }
`;

// Along the bottom edge, so the box is as tall while loading as after.
const Bar = styled.div`
  position: absolute;
  inset: auto 0 0;
  height: 3px;
  overflow: hidden;
  background: ${({ theme }) => theme.sunken};

  > div {
    height: 100%;
    background: ${({ theme }) => theme.accent};
    transition: width 0.25s ease;
  }
`;

const Claim = styled.div<{ $waiting?: boolean; $checking?: boolean }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  min-height: 78px;
  margin-bottom: 20px;
  padding: 14px 28px;
  border-radius: 16px;
  font-size: 15px;
  color: ${({ theme }) => theme.textSoft};
  background: ${({ theme, $waiting }) => ($waiting ? theme.accentSoft : theme.surface)};
  border: 1px solid ${({ theme, $waiting }) => ($waiting ? theme.accentSoft : theme.line)};

  b {
    display: block;
    font-weight: 620;
    color: ${({ theme }) => theme.text};
  }

  ${NARROW} {
    min-height: ${({ $checking }) => ($checking ? "152px" : "0")};
    padding: 16px;
  }
`;

const ProgramHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  padding: 20px 24px;

  h2 {
    font-size: 19px;
  }

  > :last-child {
    margin-left: auto;
    font-size: 19px;
    font-weight: 650;
    letter-spacing: -0.01em;
  }

  ${NARROW} {
    padding: 16px;
  }
`;

const Month = styled.details`
  border-top: 1px solid ${({ theme }) => theme.line};

  summary {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 0 24px;
    font-size: 14px;
    list-style: none;
    cursor: pointer;
    font-variant-numeric: tabular-nums;

    &::-webkit-details-marker {
      display: none;
    }

    &:hover {
      background: ${({ theme }) => theme.hover};
    }

    svg {
      color: ${({ theme }) => theme.textFaint};
      transition: transform 0.15s ease;
    }

    b {
      min-width: 92px;
      font-weight: 600;
    }

    span:last-child {
      margin-left: auto;
      font-weight: 600;
    }
  }

  &[open] summary svg {
    transform: rotate(90deg);
  }

  ${NARROW} {
    summary {
      padding: 0 16px;
    }
  }
`;

const Lines = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  background: ${({ theme }) => theme.canvas};

  td {
    height: 40px;
    padding: 6px 12px;
    color: ${({ theme }) => theme.textSoft};
    border-top: 1px solid ${({ theme }) => theme.line};
  }

  td:first-child {
    width: 190px;
    padding-left: 52px;
    font-weight: 550;
    color: ${({ theme }) => theme.text};
    white-space: nowrap;
  }

  td:last-child {
    padding-right: 24px;
    text-align: right;
    white-space: nowrap;
    color: ${({ theme }) => theme.text};
  }

  ${NARROW} {
    td:first-child {
      width: auto;
      padding-left: 16px;
      white-space: normal;
    }

    td:last-child {
      padding-right: 16px;
    }
  }
`;

const Lookup = styled.section`
  margin-top: 44px;

  h2 {
    margin-bottom: 14px;
    font-size: 19px;
  }
`;

const More = styled.div`
  padding: 12px 24px;
  background: ${({ theme }) => theme.canvas};
  border-top: 1px solid ${({ theme }) => theme.line};
`;

function LineDetail({ line }: { line: WalletLine }) {
  const parts = [
    line.source,
    line.chainName,
    line.address && <TagAddress address={line.address} chainName={line.chainName} />,
    line.note &&
      (line.txHash ? (
        <a href={`https://gnosisscan.io/tx/${line.txHash}`} target="_blank" rel="noreferrer">
          {line.note}
        </a>
      ) : (
        line.note
      )),
  ].filter(Boolean);
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "2px 16px" }}>
      {parts.map((part, i) => (
        <Fragment key={i}>{typeof part === "string" ? <span>{part}</span> : part}</Fragment>
      ))}
    </span>
  );
}

const FIRST_LINES = 20;
const NOT_CLAIMED = "Not claimed yet";

// How many payments of each kind a month has, and what they add up to.
function kindTotals(lines: WalletLine[]) {
  const kinds = new Map<string, { count: number; amount: bigint }>();
  for (const { kind, amount } of lines) {
    const sum = kinds.get(kind) ?? { count: 0, amount: 0n };
    kinds.set(kind, { count: sum.count + 1, amount: sum.amount + amount });
  }
  return [...kinds];
}

// A month's payments are only drawn once it is opened: some wallets were paid
// for more than a thousand entries.
function MonthBlock({ month, startOpen }: { month: WalletMonth; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [all, setAll] = useState(false);
  const kinds = kindTotals(month.lines);
  return (
    <Month open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <ChevronRight size={14} />
        <b>{formatMonthLabel(month.label)}</b>
        <Muted>
          {month.lines.length === 1 ? month.lines[0].kind : `${month.lines.length.toLocaleString()} payments`}
          {month.lines.some((line) => line.note === NOT_CLAIMED) && ", not claimed yet"}
        </Muted>
        <span>
          <Amount wei={month.total} />
        </span>
      </summary>
      {open && (
        <Lines aria-label={`Payments for ${formatMonthLabel(month.label)}`}>
          <tbody>
            {kinds.length > 1 &&
              month.lines.length > 4 &&
              kinds.map(([kind, { count, amount }]) => (
                <tr key={kind}>
                  <td>{kind}</td>
                  <td>
                    {count.toLocaleString()} payment{count === 1 ? "" : "s"} together
                  </td>
                  <td>
                    <Amount wei={amount} />
                  </td>
                </tr>
              ))}
            {(all ? month.lines : month.lines.slice(0, FIRST_LINES)).map((line, i) => (
              <tr key={i}>
                <td>{line.kind}</td>
                <td>
                  <LineDetail line={line} />
                </td>
                <td>
                  <Amount wei={line.amount} />
                </td>
              </tr>
            ))}
          </tbody>
        </Lines>
      )}
      {open && !all && month.lines.length > FIRST_LINES && (
        <More>
          <SecondaryButton type="button" onClick={() => setAll(true)}>
            Show all {month.lines.length.toLocaleString()} payments
          </SecondaryButton>
        </More>
      )}
    </Month>
  );
}

const ProgramHistory = memo(function ProgramHistory({ program }: { program: WalletProgram }) {
  const theme = useTheme();
  const { name, path } = PROGRAMS[program.program];
  return (
    <Panel>
      <ProgramHead>
        <span style={{ display: "flex", color: theme[program.program] }}>
          <ProgramLogo id={program.program} size={26} />
        </span>
        <h2>
          <Link to={path} style={{ color: "inherit" }}>
            {name}
          </Link>
        </h2>
        <Muted>
          {program.months.length} month{program.months.length === 1 ? "" : "s"}
        </Muted>
        <span>{formatPNKWhole(program.total)} PNK</span>
      </ProgramHead>
      {program.months.map((month, i) => (
        <MonthBlock key={month.label} month={month} startOpen={i === 0 && month.lines.length <= 12} />
      ))}
    </Panel>
  );
});

interface Loading {
  phase: Phase;
  progress: ProgressState;
  errors: string[];
  wallet: WalletProgram | null;
  retry: () => void;
}

const sumOf = (months: { amount: bigint }[]) => months.reduce((sum, { amount }) => sum + amount, 0n);

// Staking rewards wait in a contract until the juror claims them. The box keeps
// its place while the answer loads, so nothing below it moves.
function ClaimStatus({ state, partial, retry }: { state: UnclaimedState; partial: boolean; retry: () => void }) {
  if (state.phase === "checking") {
    return (
      <Claim $checking role="status">
        Checking which Staking rewards are claimed…
      </Claim>
    );
  }
  if (state.phase === "error") {
    return (
      <Claim role="alert">
        Couldn't check which Staking rewards are still to be claimed.
        <SecondaryButton type="button" onClick={retry}>
          Try again
        </SecondaryButton>
      </Claim>
    );
  }
  const mainnet = sumOf(state.mainnet);
  const gnosis = sumOf(state.gnosis);
  if (mainnet + gnosis === 0n) {
    return (
      <Claim role="status">
        {partial
          ? "The Staking rewards that loaded are all claimed. Some months are missing."
          : "All Staking rewards of this wallet are claimed."}
      </Claim>
    );
  }
  const where =
    mainnet > 0n && gnosis > 0n
      ? `${formatPNK(mainnet)} on Ethereum Mainnet and ${formatPNK(gnosis)} on Gnosis. Claim on each network in Kleros Court.`
      : `On ${mainnet > 0n ? "Ethereum Mainnet" : "Gnosis"}. Claim in Kleros Court with this wallet.`;
  return (
    <Claim $waiting role="status">
      <span>
        <b>{formatPNK(mainnet + gnosis)} PNK of Staking rewards not claimed yet</b>
        {where}
      </span>
      <LinkButton href={COURT_URL} target="_blank" rel="noreferrer">
        Open Kleros Court <ExternalIcon size={14} />
      </LinkButton>
    </Claim>
  );
}

// The staking history with the payments still to be claimed marked as such.
function markUnclaimed(program: WalletProgram | null, state: UnclaimedState): WalletProgram | null {
  if (program === null || state.phase !== "done") return program;
  const waiting = {
    "Ethereum Mainnet": new Set(state.mainnet.map(({ label }) => label)),
    Gnosis: new Set(state.gnosis.map(({ label }) => label)),
  } as Record<string, Set<string>>;
  return {
    ...program,
    months: program.months.map((month) => ({
      ...month,
      lines: month.lines.map((line) =>
        waiting[line.source ?? ""]?.has(month.label) ? { ...line, note: NOT_CLAIMED } : line
      ),
    })),
  };
}

const NOT_PAID: Pick<Loading, "phase" | "errors" | "wallet"> = { phase: "done", errors: [], wallet: null };

function SplitItem({ id, state }: { id: PaidProgramId; state: Loading }) {
  const theme = useTheme();
  const { phase, progress, wallet, errors } = state;
  // Not finding the wallet proves nothing while a part is missing.
  const unsure = phase === "done" && wallet === null && errors.length > 0;
  const pct = progress.total > 0 ? (progress.done / progress.total) * 100 : 0;
  return (
    <div>
      <dt>
        <i style={{ background: theme[id] }} />
        {PROGRAMS[id].name}
      </dt>
      {phase === "fetching" && (
        <>
          <dd>…</dd>
          <dd>
            {id === "poh" || progress.total === 0
              ? "Checking"
              : `Checking ${progress.done} of ${progress.total} snapshots`}
            <Bar>
              <div style={{ width: `${pct}%` }} />
            </Bar>
          </dd>
        </>
      )}
      {phase === "error" && (
        <>
          <dd>Unknown</dd>
          <dd>This program didn't load.</dd>
        </>
      )}
      {unsure && (
        <>
          <dd>Unknown</dd>
          <dd>Nothing found, but some months didn't load.</dd>
        </>
      )}
      {phase === "done" && !unsure && (
        <>
          <dd>{wallet ? `${formatPNKWhole(wallet.total)} PNK` : "Nothing"}</dd>
          <dd>
            {!wallet
              ? "No rewards for this wallet"
              : wallet.rank !== undefined
                ? `Number ${wallet.rank.toLocaleString()} of ${wallet.outOf.toLocaleString()} recipients`
                : `One of ${wallet.outOf.toLocaleString()} recipients`}
          </dd>
        </>
      )}
    </div>
  );
}

function WalletProfile({ address }: { address: string }) {
  useTitle(shortAddress(address));
  const theme = useTheme();
  // Reading a wallet's months means downloading a program's every snapshot, so
  // first check the short list of who it paid. Unless the list is complete, a
  // wallet that isn't on it is looked up in the snapshots all the same.
  const known = useSnapshotWallets();
  const listed = known.phase === "done" && known.errors.length === 0 ? known.data : null;
  const unpaid = (id: "staking" | "curate") => listed !== null && !listed[id].has(address);
  const look = (id: "staking" | "curate") => known.phase !== "fetching" && !unpaid(id);
  const staking = useStakingRewards(look("staking"));
  const curate = useCurateRewards(look("curate"));
  const poh = usePohRewards();
  useEffect(() => rememberWallet(address), [address]);

  const stakingPaid = useMemo(() => staking.data && stakingWallet(staking.data, address), [staking.data, address]);
  const { state: unclaimed, retry: checkAgain } = useUnclaimedStaking(stakingPaid ? staking.data : null, address);
  const stakingShown = useMemo(() => markUnclaimed(stakingPaid, unclaimed), [stakingPaid, unclaimed]);
  const curatePaid = useMemo(() => curate.data && curateWallet(curate.data, address), [curate.data, address]);
  const pohPaid = useMemo(() => poh.data && pohWallet(poh.data, address), [poh.data, address]);
  const states: Record<PaidProgramId, Loading> = {
    staking: unpaid("staking") ? { ...staking, ...NOT_PAID } : { ...staking, wallet: stakingPaid },
    curate: unpaid("curate") ? { ...curate, ...NOT_PAID } : { ...curate, wallet: curatePaid },
    poh: { ...poh, wallet: pohPaid },
  };

  const loading = PAID_PROGRAMS.some((id) => states[id].phase === "fetching");
  const missing = PAID_PROGRAMS.filter((id) => states[id].phase === "error" || states[id].errors.length > 0);
  const paid = PAID_PROGRAMS.filter((id) => states[id].phase === "done")
    .map((id) => states[id].wallet)
    .filter((wallet): wallet is WalletProgram => wallet !== null);
  const total = paid.reduce((sum, program) => sum + program.total, 0n);

  const timeline = useMemo(
    () => mergeTimelines([stakingPaid, curatePaid, pohPaid].map(monthlyAmounts)),
    [stakingPaid, curatePaid, pohPaid],
  );
  const series = PAID_PROGRAMS.map((id) => ({ name: PROGRAMS[id].name, color: theme[id] }));
  const latest = timeline[timeline.length - 1];
  const neverPaid = !loading && paid.length === 0 && missing.length === 0;

  function download() {
    const names = Object.fromEntries(PAID_PROGRAMS.map((id) => [id, PROGRAMS[id].name])) as Record<
      PaidProgramId,
      string
    >;
    downloadBlob(
      new Blob([toCsv(walletCsv(paid, names))], { type: "text/csv" }),
      `kleros-rewards-${address}${missing.length > 0 ? "-partial" : ""}.csv`,
    );
  }

  // What the page is made of depends on the list, so nothing is drawn before it.
  const listing = known.phase === "fetching";

  return (
    <>
      <Identity>
        <div>
          <h1>
            <Mono>{address}</Mono>
            <CopyButton value={address} label="Copy address" />
          </h1>
          <p>
            <a href={`https://etherscan.io/address/${address}`} target="_blank" rel="noreferrer">
              Etherscan
            </a>
            <a href={`https://gnosisscan.io/address/${address}`} target="_blank" rel="noreferrer">
              Gnosisscan
            </a>
          </p>
        </div>
        {!loading && paid.length > 0 && (
          <SecondaryButton type="button" onClick={download}>
            <DownloadIcon /> CSV
          </SecondaryButton>
        )}
      </Identity>

      {!loading && missing.length > 0 && (
        <Notice tone="error" onRetry={() => missing.forEach((id) => states[id].retry())}>
          <b>This total may be incomplete.</b> Not everything loaded from{" "}
          {missing.map((id) => PROGRAMS[id].name).join(" and ")}.
        </Notice>
      )}

      {(stakingPaid || (listed?.staking.has(address) && staking.phase === "fetching")) && (
        <ClaimStatus state={unclaimed} partial={(staking.data?.missing.length ?? 0) > 0} retry={checkAgain} />
      )}

      {listing && (
        <Muted role="status" style={{ display: "block", minHeight: "100vh" }}>
          Checking this wallet…
        </Muted>
      )}

      {!listing && !neverPaid && (
        <Panel>
          <PanelBody>
            <Label>{loading ? "Found so far" : "Total rewards"}</Label>
            <Headline>
              {formatPNKWhole(total)}
              <small>PNK</small>
            </Headline>
            <Label style={{ marginTop: 8 }}>
              {loading
                ? "Still checking"
                : latest &&
                  `Latest: ${formatPNK(latest.amounts.reduce((sum, amount) => sum + amount, 0n))} PNK for ${formatMonthLabel(latest.label)}`}
            </Label>
            <Split style={timeline.length < 2 ? { marginBottom: 0 } : undefined}>
              {PAID_PROGRAMS.map((id) => (
                <SplitItem key={id} id={id} state={states[id]} />
              ))}
            </Split>
            {timeline.length > 1 && (
              <>
                <PanelHead>
                  <Label>
                    PNK by month, {formatStart(timeline[0].label)} to{" "}
                    {formatMonthLabel(timeline[timeline.length - 1].label)}
                  </Label>
                  <ChartLegend series={series.filter((_, k) => timeline.some((point) => point.amounts[k] > 0n))} />
                </PanelHead>
                <TimelineChart
                  name="Rewards to this wallet"
                  points={timeline.map(({ label, amounts }) => ({ label, values: amounts.map(toPnkNumber) }))}
                  series={series}
                  height={220}
                  unit="PNK"
                />
              </>
            )}
          </PanelBody>
        </Panel>
      )}

      {neverPaid && (
        <Notice>
          No rewards found for this address in Staking, Curate or Proof of Humanity. Rewards go to the wallet that
          staked, submitted or claimed, so check any others you use.
        </Notice>
      )}

      {!listing &&
        paid.map((program) => (
          <ProgramHistory
            key={program.program}
            program={program.program === "staking" && stakingShown ? stakingShown : program}
          />
        ))}

      <Lookup>
        <h2>Look up another wallet</h2>
        <WalletSearch />
      </Lookup>
    </>
  );
}

export default function Wallet() {
  const { address = "" } = useParams();
  if (isAddress(address)) return <WalletProfile key={address.toLowerCase()} address={address.toLowerCase()} />;
  return (
    <>
      <h1 style={{ marginBottom: 8, fontSize: 32 }}>That isn't a wallet address</h1>
      <p style={{ marginBottom: 24 }}>An address is 0x followed by 40 characters. Search for the part you have.</p>
      <WalletSearch query={address} />
    </>
  );
}
