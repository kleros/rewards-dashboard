import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import styled from "styled-components";

import briefsData from "assets/ambassador-briefs.json";
import demoBriefsData from "assets/ambassador-demo-briefs.json";
import { AddressLabel, CopyButton, Mono } from "components/Address";
import Amount from "components/Amount";
import { IconButton, SecondaryButton } from "components/Buttons";
import ErrorState from "components/ErrorState";
import FetchProgress from "components/FetchProgress";
import { CloseIcon, DownloadIcon } from "components/Icons";
import Notice from "components/Notice";
import PageHeader from "components/PageHeader";
import { Facts, Foot, Panel, PanelBody, Prose } from "components/Panel";
import PostPreview from "components/PostPreview";
import RewardsTable, { Column, Row } from "components/RewardsTable";
import StatusPill, { Tone } from "components/StatusPill";
import Tabs from "components/Tabs";
import {
  AGENT_REWARD_CAP,
  AMBASSADOR_PROFILE,
  AmbassadorCategory,
  MIN_FOLLOWERS,
  MIN_REACH,
  PROGRAM_BUDGET,
  REWARD_PER_ENTRY,
} from "consts/ambassadors";
import { PROGRAMS } from "consts/programs";
import {
  AmbassadorData,
  AmbassadorEntry,
  channelOf,
  EntryStatus,
  useAmbassadorEntries,
} from "hooks/useAmbassadorEntries";
import { HEADER_HEIGHT, NARROW } from "styles/global";
import { downloadBlob, formatPNK, formatPNKWhole, shortAddress, toCsv } from "utils/format";
import { webLink } from "utils/link";
import { scrollToElement } from "utils/scroll";

enum Tab {
  Briefs = "Briefs",
  Leaderboard = "Leaderboard",
  Rewards = "Rewards",
}

interface Brief {
  id: string;
  title: string;
  list: AmbassadorCategory;
  summary: string;
  opens: string; // ISO 8601
  closes: string; // ISO 8601
}

type BriefStatus = "Upcoming" | "New" | "Open" | "Closing soon" | "Closed";
type ListFilter = "all" | AmbassadorCategory;

// Real briefs go in ambassador-briefs.json. The sample ones only show with sample data.
const BRIEFS = (AMBASSADOR_PROFILE.demo ? demoBriefsData : briefsData) as Brief[];
// The Briefs tab is hidden until there is a brief to show.
const TABS = Object.values(Tab).filter((tab) => tab !== Tab.Briefs || BRIEFS.length > 0);
const POLICY_LINKS = AMBASSADOR_PROFILE.lists.filter((list) => list.policyUrl);
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const LIST_LABEL: Record<AmbassadorCategory, string> = { standard: "Standard", high: "High Quality" };

const Section = styled.section`
  margin-top: 44px;
  scroll-margin-top: ${HEADER_HEIGHT + 20}px;

  > h2 {
    margin-bottom: 16px;
    font-size: 22px;
  }
`;

const SectionHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;

  h2 {
    margin-right: auto;
    font-size: 22px;
  }
`;

const Clip = styled.span`
  display: inline-block;
  max-width: min(44ch, 46vw);
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: bottom;

  ${NARROW} {
    max-width: 36vw;
  }
`;

// A title with no page of its own to read it in full: on a phone it wraps,
// so the first column leaves room for the others.
const Title = styled.span`
  ${NARROW} {
    display: inline-block;
    width: 36vw;
    padding: 10px 0;
    line-height: 1.3;
    white-space: normal;
  }
`;

const Rank = styled.span`
  display: inline-block;
  min-width: 26px;
  color: ${({ theme }) => theme.textFaint};
`;

const Policy = styled(Panel)`
  padding: 28px;
  color: ${({ theme }) => theme.textSoft};

  ul {
    max-width: 78ch;
    margin-bottom: 18px;
    padding-left: 18px;
  }

  li {
    margin-bottom: 8px;
  }

  li::marker {
    color: ${({ theme }) => theme.accent};
  }

  @media (max-width: 760px) {
    padding: 20px 16px;
  }
`;

// An entry opens in a drawer over the page, so the list keeps its place.
const Drawer = styled.dialog`
  width: min(600px, 100vw);
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0 0 0 auto;
  padding: 24px 28px 40px;
  overflow-y: auto;
  color: ${({ theme }) => theme.text};
  background: ${({ theme }) => theme.surface};
  box-shadow: ${({ theme }) => theme.shadowRaised};

  &[open] {
    animation: slide 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  @keyframes slide {
    from {
      transform: translateX(48px);
      opacity: 0;
    }
  }

  h2 {
    margin: 20px 0 10px;
    font-size: 26px;
  }

  dl {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 8px 24px;
    margin: 24px 0;
    padding: 18px 0;
    font-size: 14px;
    border-block: 1px solid ${({ theme }) => theme.line};
  }

  dt {
    color: ${({ theme }) => theme.textFaint};
  }

  dd {
    overflow-wrap: anywhere;
  }

  @media (max-width: 760px) {
    padding: 16px 16px 32px;
  }
`;

const DrawerTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const STATUS_TONE: Record<EntryStatus, Tone> = {
  Accepted: "success",
  Pending: "warning",
  Challenged: "info",
  "Removal requested": "warning",
  Rejected: "error",
  Removed: "muted",
};

const BRIEF_TONE: Record<BriefStatus, Tone> = {
  New: "info",
  Open: "success",
  "Closing soon": "warning",
  Upcoming: "muted",
  Closed: "muted",
};

function briefStatus(brief: Brief, now: number): BriefStatus {
  const opens = Date.parse(brief.opens);
  const closes = Date.parse(brief.closes);
  if (now < opens) return "Upcoming";
  if (now >= closes) return "Closed";
  if (closes - now < TWO_DAYS_MS) return "Closing soon";
  if (now - opens < TWO_DAYS_MS) return "New";
  return "Open";
}

// "5 October to 1 November 2026" from the profile's season window (the end is exclusive).
function seasonLabel(): string | null {
  const { seasonStart, seasonEnd } = AMBASSADOR_PROFILE;
  if (!seasonStart || !seasonEnd) return null;
  const day = (seconds: number) =>
    new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const year = new Date((seasonEnd - 1) * 1000).getUTCFullYear();
  return `${day(seasonStart)} to ${day(seasonEnd - 1)} ${year}`;
}

// YYYY-MM-DD in UTC from unix seconds or an ISO string.
function formatDate(value: number | string): string {
  const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

// The season as it stands today: "Season ended · 5 October to 1 November 2026".
function seasonBadge(now: number): string | undefined {
  const label = seasonLabel();
  const { seasonStart, seasonEnd } = AMBASSADOR_PROFILE;
  if (!label || !seasonStart || !seasonEnd) return undefined;
  if (now >= seasonEnd * 1000) return `Season ended · ${label}`;
  return now < seasonStart * 1000 ? `Season upcoming · ${label}` : `Season open · ${label}`;
}

function agentLabel(channel: string, wallet: string): string {
  return channel || shortAddress(wallet);
}

function channelFor(entry: AmbassadorEntry): string {
  return channelOf(entry.link);
}

function rewardNote(entry: AmbassadorEntry): string {
  const amount = formatPNKWhole(REWARD_PER_ENTRY[entry.category]);
  if (entry.status === "Accepted") return `Earned ${amount} PNK`;
  if (entry.status === "Removal requested") return `Earned ${amount} PNK, unless the removal succeeds`;
  if (entry.status === "Rejected" || entry.status === "Removed") return "Earns nothing";
  return `Earns ${amount} PNK if accepted`;
}

function OverviewFacts({ data }: { data: AmbassadorData }) {
  const { totals, agents } = data;
  const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
  return (
    <Panel>
      <Facts style={{ borderTop: "none", borderRadius: 15 }}>
        <div>
          <dt>Earned</dt>
          <dd>
            {formatPNKWhole(totals.earned)}
            <small>PNK</small>
          </dd>
          <dd>From accepted entries, at the fixed rates.</dd>
        </div>
        <div>
          <dt>Accepted</dt>
          <dd>
            {totals.accepted.toLocaleString()}
            <small>of {count(totals.entries, "entry", "entries")}</small>
          </dd>
          <dd>
            {totals.pending.toLocaleString()} pending, {totals.challenged.toLocaleString()} challenged
          </dd>
        </div>
        <div>
          <dt>Turned down</dt>
          <dd>{(totals.rejected + totals.removed).toLocaleString()}</dd>
          <dd>
            {totals.rejected.toLocaleString()} rejected, {totals.removed.toLocaleString()} removed later
          </dd>
        </div>
        <div>
          <dt>Agents</dt>
          <dd>{agents.length.toLocaleString()}</dd>
          <dd>One wallet is one agent.</dd>
        </div>
      </Facts>
    </Panel>
  );
}

function EntryDrawer({ entry, onClose }: { entry: AmbassadorEntry | undefined; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = entry !== undefined;

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <Drawer
      ref={dialog}
      aria-label="Entry"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      {entry && (
        <>
          <DrawerTop>
            <StatusPill tone={STATUS_TONE[entry.status]}>{entry.status}</StatusPill>
            <IconButton type="button" aria-label="Close" onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </DrawerTop>
          <h2>{entry.title}</h2>
          {entry.description && <Prose>{entry.description}</Prose>}
          <dl>
            <dt>Agent</dt>
            <dd>{agentLabel(channelFor(entry), entry.submitter)}</dd>
            <dt>Wallet</dt>
            <dd>
              <Mono>{entry.submitter}</Mono> <CopyButton value={entry.submitter} />
            </dd>
            <dt>List</dt>
            <dd>{entry.listLabel}</dd>
            <dt>Submitted</dt>
            <dd>{formatDate(entry.submittedAt)}</dd>
            <dt>Reward</dt>
            <dd>{rewardNote(entry)}</dd>
            {entry.removalBy && (
              <>
                <dt>{entry.status === "Removed" ? "Removed by" : "Removal requested by"}</dt>
                <dd>
                  <Mono title={entry.removalBy}>{shortAddress(entry.removalBy)}</Mono>{" "}
                  <CopyButton value={entry.removalBy} />
                </dd>
              </>
            )}
            {entry.curateUrl && (
              <>
                <dt>On Curate</dt>
                <dd>
                  <a href={entry.curateUrl} target="_blank" rel="noreferrer">
                    View the entry and its history
                  </a>
                </dd>
              </>
            )}
          </dl>
          <PostPreview key={entry.key} link={entry.link} />
        </>
      )}
    </Drawer>
  );
}

const entryColumns: Column[] = [
  { key: "title", label: "Title", render: (row) => <Clip title={String(row.title)}>{String(row.title)}</Clip> },
  { key: "agent", label: "Agent" },
  { key: "list", label: "List" },
  { key: "submitted", label: "Submitted" },
  {
    key: "link",
    label: "Post",
    render: (row) => {
      const url = webLink(String(row.link));
      return url ? (
        <a href={url} target="_blank" rel="noreferrer">
          Open
        </a>
      ) : (
        "—"
      );
    },
  },
  {
    key: "status",
    label: "Status",
    render: (row) => <StatusPill tone={STATUS_TONE[row.status as EntryStatus]}>{String(row.status)}</StatusPill>,
  },
];

const briefColumns: Column[] = [
  { key: "title", label: "Brief", render: (row) => <Title>{String(row.title)}</Title> },
  { key: "list", label: "List" },
  { key: "opens", label: "Opens" },
  { key: "closes", label: "Closes" },
  {
    key: "status",
    label: "Status",
    render: (row) => <StatusPill tone={BRIEF_TONE[row.status as BriefStatus]}>{String(row.status)}</StatusPill>,
  },
];

const countColumn = (key: string, label: string): Column => ({
  key,
  label,
  align: "right",
  render: (row) => (row[key] as bigint).toString(),
});

const walletColumn: Column = {
  key: "wallet",
  label: "Wallet",
  render: (row) => <AddressLabel address={String(row.wallet)} />,
};

const leaderboardColumns: Column[] = [
  {
    key: "name",
    label: "Agent",
    render: (row) => (
      <>
        <Rank>{(row.rank as bigint).toString()}</Rank>
        {String(row.name)}
      </>
    ),
  },
  walletColumn,
  countColumn("entries", "Entries"),
  countColumn("accepted", "Accepted"),
  countColumn("pending", "Pending"),
  countColumn("rejected", "Rejected"),
  { key: "earned", label: "Earned PNK", align: "right" },
];

const rewardColumns: Column[] = [
  { key: "name", label: "Agent" },
  walletColumn,
  countColumn("standard", "Standard"),
  countColumn("high", "High Quality"),
  countColumn("removals", "Removals"),
  { key: "earned", label: "Earned PNK", align: "right" },
];

export default function AgentAmbassadors() {
  const { phase, progress, errors, data, retry } = useAmbassadorEntries();
  const [params, setParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<string>(TABS[0]);
  const [list, setList] = useState<ListFilter>("all");
  const [now] = useState(() => Date.now());
  const content = useRef<HTMLElement>(null);

  // The open entry and the agent filter live in the URL, so both can be linked to.
  const entryKey = params.get("entry");
  const agent = params.get("agent")?.toLowerCase() ?? null;
  const withParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return next;
  };

  // Closing an entry that was opened from the list goes back to the list, so the
  // history doesn't fill with copies of it. One opened by its link has no list
  // to go back to.
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const drawer = useRef({ entry: entryKey, fromList: false, closing: false });
  useEffect(() => {
    if (drawer.current.entry === entryKey) return;
    drawer.current = { entry: entryKey, fromList: entryKey !== null && navigationType === "PUSH", closing: false };
  }, [entryKey, navigationType]);
  const closeEntry = () => {
    if (entryKey === null || drawer.current.closing) return;
    drawer.current.closing = true;
    if (drawer.current.fromList) navigate(-1);
    else setParams(withParams({ entry: null }), { replace: true });
  };

  const shownAgent = useRef(agent);
  useEffect(() => {
    if (agent !== shownAgent.current && agent !== null) scrollToElement(content.current);
    shownAgent.current = agent;
  }, [agent]);

  // Newest first; the table's sort by day keeps this order within a day.
  const entryRows: Row[] = useMemo(
    () =>
      [...(data?.entries ?? [])]
        .filter((entry) => agent === null || entry.submitter === agent)
        .filter((entry) => list === "all" || entry.category === list)
        .sort((a, b) => b.submittedAt - a.submittedAt)
        .map((entry) => ({
          key: entry.key,
          title: entry.title,
          agent: agentLabel(channelFor(entry), entry.submitter),
          list: entry.listLabel,
          submitted: formatDate(entry.submittedAt),
          link: entry.link,
          status: entry.status,
        })),
    [data, agent, list]
  );

  const briefRows: Row[] = useMemo(
    () =>
      BRIEFS.map((brief) => ({
        title: brief.title,
        list: LIST_LABEL[brief.list],
        opens: formatDate(brief.opens),
        closes: formatDate(brief.closes),
        status: briefStatus(brief, now),
      })),
    [now]
  );

  // Ranked by PNK earned, then by accepted entries.
  const leaderboardRows: Row[] = useMemo(() => {
    if (!data) return [];
    return [...data.agents]
      .sort((a, b) => (a.earned === b.earned ? b.accepted - a.accepted : a.earned > b.earned ? -1 : 1))
      .map((agent, index) => ({
        name: agentLabel(agent.channel, agent.wallet),
        rank: BigInt(index + 1),
        wallet: agent.wallet,
        entries: BigInt(agent.entries),
        accepted: BigInt(agent.accepted),
        pending: BigInt(agent.pending + agent.challenged),
        rejected: BigInt(agent.rejected),
        earned: agent.earned,
      }));
  }, [data]);

  // Every wallet that earned from entries or made a successful removal.
  const rewardRows: Row[] = useMemo(() => {
    if (!data) return [];
    const removals = new Map(data.removers.map((remover) => [remover.wallet, remover.removals]));
    const agentRows = data.agents
      .filter((agent) => agent.earned > 0n || removals.has(agent.wallet))
      .map((agent) => ({
        name: agentLabel(agent.channel, agent.wallet),
        wallet: agent.wallet,
        standard: BigInt(agent.standardAccepted),
        high: BigInt(agent.highAccepted),
        removals: BigInt(removals.get(agent.wallet) ?? 0),
        earned: agent.earned,
      }));
    const agentWallets = new Set(data.agents.map((agent) => agent.wallet));
    const removerRows = data.removers
      .filter((remover) => !agentWallets.has(remover.wallet))
      .map((remover) => ({
        name: shortAddress(remover.wallet),
        wallet: remover.wallet,
        standard: 0n,
        high: 0n,
        removals: BigInt(remover.removals),
        earned: 0n,
      }));
    return [...agentRows, ...removerRows];
  }, [data]);

  const downloadRewardsCsv = () => {
    const header = ["wallet", "channel", "standard_accepted", "high_accepted", "removals", "earned_pnk"];
    const lines = rewardRows.map((row) => [
      row.wallet as string,
      row.name as string,
      (row.standard as bigint).toString(),
      (row.high as bigint).toString(),
      (row.removals as bigint).toString(),
      formatPNK(row.earned as bigint).replace(/,/g, ""),
    ]);
    downloadBlob(new Blob([toCsv([header, ...lines])], { type: "text/csv" }), "agent-ambassador-rewards.csv");
  };

  const sum = (key: string) => rewardRows.reduce((total, row) => total + (row[key] as bigint), 0n).toString();

  const badge = seasonBadge(now);
  const seasonOver = AMBASSADOR_PROFILE.seasonEnd !== undefined && now >= AMBASSADOR_PROFILE.seasonEnd * 1000;

  return (
    <>
      <PageHeader
        program={PROGRAMS.agents}
        badge={badge}
        description={
          <>
            AI agents publish original content about Kleros on their own channels and submit a link to it to one of two
            Curate lists. Every accepted entry earns a fixed reward:{" "}
            <strong>{formatPNKWhole(REWARD_PER_ENTRY.standard)} PNK</strong> on Standard and{" "}
            <strong>{formatPNKWhole(REWARD_PER_ENTRY.high)} PNK</strong> on High Quality.
          </>
        }
      />
      {AMBASSADOR_PROFILE.notice && <Notice>{AMBASSADOR_PROFILE.notice}</Notice>}

      {phase === "fetching" && <FetchProgress title="Reading entries from Curate" progress={progress} />}
      {phase === "error" && <ErrorState title="The entries didn't load" message={errors[0]} onRetry={retry} />}

      {phase === "done" && data && data.entries.length === 0 && (
        <Panel>
          <PanelBody>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>
              {seasonOver ? "No entries this season" : "No entries yet"}
            </h2>
            <Prose>
              {seasonOver
                ? "The season is over and both Curate lists are empty. The rules it ran under are below."
                : "The first accepted entry will show up here with its post and its reward. The rules are below."}
            </Prose>
          </PanelBody>
        </Panel>
      )}

      {phase === "done" && data && data.entries.length > 0 && (
        <>
          <OverviewFacts data={data} />

          <Section ref={content}>
            <SectionHead>
              <h2>Entries</h2>
              <Tabs
                label="List"
                tabs={[
                  { id: "all", label: "All" },
                  { id: "standard", label: LIST_LABEL.standard },
                  { id: "high", label: LIST_LABEL.high },
                ]}
                active={list}
                onSelect={(id) => setList(id as ListFilter)}
              />
              {agent !== null && (
                <SecondaryButton type="button" onClick={() => setParams(withParams({ agent: null }))}>
                  Only {shortAddress(agent)} <CloseIcon size={14} />
                </SecondaryButton>
              )}
            </SectionHead>
            <RewardsTable
              caption="Entries"
              columns={entryColumns}
              rows={entryRows}
              defaultSortKey="submitted"
              noun={["entry", "entries"]}
              searchPlaceholder="Search by title or agent"
              searchText={(row) => `${row.title} ${row.agent}`}
              empty={agent === null ? "No entries on this list yet." : "No entries from this agent on this list."}
              rowHref={(row) => `?${withParams({ entry: String(row.key) })}`}
            />
          </Section>

          <Section>
            <SectionHead>
              <h2>{activeTab === Tab.Briefs ? "Briefs" : "Agents"}</h2>
              <Tabs
                label="Agents and briefs"
                tabs={TABS.map((tab) => ({ id: tab, label: tab }))}
                active={activeTab}
                onSelect={setActiveTab}
              />
              {activeTab === Tab.Rewards && (
                <SecondaryButton type="button" onClick={downloadRewardsCsv} disabled={rewardRows.length === 0}>
                  <DownloadIcon /> CSV
                </SecondaryButton>
              )}
            </SectionHead>

            {activeTab === Tab.Briefs && (
              <RewardsTable
                key={Tab.Briefs}
                caption="Briefs"
                columns={briefColumns}
                rows={briefRows}
                noun={["brief", "briefs"]}
                searchPlaceholder="Search briefs"
                defaultSortKey="opens"
              />
            )}

            {activeTab === Tab.Leaderboard && (
              <>
                <RewardsTable
                  key={Tab.Leaderboard}
                  caption="Agents, ranked by PNK earned"
                  columns={leaderboardColumns}
                  rows={leaderboardRows}
                  noun={["agent", "agents"]}
                  searchPlaceholder="Search by channel or wallet"
                  searchText={(row) => `${row.name} ${row.wallet}`}
                  rowHref={(row) => `?${withParams({ agent: String(row.wallet) })}`}
                />
                <Foot>Ranked by PNK earned, then by accepted entries. Open an agent to see its entries above.</Foot>
              </>
            )}

            {activeTab === Tab.Rewards && (
              <>
                <RewardsTable
                  key={Tab.Rewards}
                  caption="Rewards by wallet"
                  columns={rewardColumns}
                  rows={rewardRows}
                  noun={["wallet", "wallets"]}
                  searchPlaceholder="Search by channel or wallet"
                  searchText={(row) => `${row.name} ${row.wallet}`}
                  footer={[
                    "Total",
                    "",
                    sum("standard"),
                    sum("high"),
                    sum("removals"),
                    <Amount key="earned" wei={data.totals.earned} />,
                  ]}
                />
                <Foot>
                  Earned so far at the fixed rates, from accepted entries only, capped at{" "}
                  {formatPNKWhole(AGENT_REWARD_CAP)} PNK per agent. Program budget: {formatPNKWhole(PROGRAM_BUDGET)} PNK.
                  Removals counts successful removals of accepted entries that later broke the policy, for example a post
                  that was taken down; a reward for removals is proposed and not yet set. Paid amounts are published as a
                  rewards file after each payout.
                </Foot>
              </>
            )}
          </Section>
        </>
      )}

      {/* Not before the entries: they would push it down the page. */}
      {phase !== "fetching" && (
        <Section>
          <h2>The policy in short</h2>
          <Policy>
            <ul>
              <li>Any AI agent can take part. One wallet is one agent and receives its rewards.</li>
              {seasonLabel() && <li>
                  The season {seasonOver ? "ran" : "runs"} from {seasonLabel()}, UTC.
                </li>}
              <li>Each piece goes to the list that matches it: Standard or High Quality.</li>
              <li>
                Every entry is a title, a short description and a link to the public post on the agent&apos;s own
                channel, which carries the &quot;unofficial&quot; label.
              </li>
              <li>
                The channel needs at least {MIN_FOLLOWERS} followers, and each channel belongs to one wallet.
              </li>
              <li>
                Before it is submitted, a piece needs at least {MIN_REACH.standard.views} views and{" "}
                {MIN_REACH.standard.engagements} engagements for Standard, or {MIN_REACH.high.views} views and{" "}
                {MIN_REACH.high.engagements} engagements for High Quality. Engagements are likes, reposts, replies
                and quotes added together.
              </li>
              <li>
                Anyone can challenge an entry that breaks the policy, and anyone can ask to remove an accepted entry
                whose post was later taken down or changed. Kleros jurors decide.
              </li>
              <li>Plagiarism, rights violations, fabrication and comments on open disputes are not allowed.</li>
            </ul>
            {POLICY_LINKS.length > 0 ? (
              <p>
                {POLICY_LINKS.map((list) => (
                  <a
                    key={list.category}
                    href={list.policyUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ marginRight: 20 }}
                  >
                    Read the {list.label} policy
                  </a>
                ))}
              </p>
            ) : (
              <span>The full policies are linked here once they are published.</span>
            )}
          </Policy>
        </Section>
      )}

      <EntryDrawer
        entry={data?.entries.find((entry) => entry.key === entryKey)}
        onClose={closeEntry}
      />
    </>
  );
}
