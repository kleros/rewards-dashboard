import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { COURT_URL, GNOSIS_RPC_URLS, IPFS_GATEWAY, MERKLE_REDEEM, PNK_TOKEN_ADDRESS, STAKING_SNAPSHOTS_URL } from "../src/consts/index";
import { PROGRAM_LIST } from "../src/consts/programs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const guide = read("public/llms.txt");

test("the guide for agents names the sources the app uses", () => {
  const sources = [
    COURT_URL,
    GNOSIS_RPC_URLS[0],
    IPFS_GATEWAY,
    MERKLE_REDEEM.gnosis.contract,
    MERKLE_REDEEM.mainnet.contract,
    PNK_TOKEN_ADDRESS,
    STAKING_SNAPSHOTS_URL,
    ...PROGRAM_LIST.map(({ path }) => `https://rewards.kleros.io${path}`),
  ];
  for (const source of sources) assert.ok(guide.includes(source), `${source} is missing from public/llms.txt`);
});

test("the guide for agents has the Agent Ambassadors lists, policies and rates", () => {
  // Read as text: the module needs Vite's import.meta.env.
  const code = read("src/consts/ambassadors.ts");
  const live = code.slice(code.indexOf("  gnosis: {"));
  const facts = live.match(/0x[0-9a-f]{40}|https:\/\/cdn[^"]+/g) ?? [];
  assert.equal(facts.length, 4);
  const pnk = (pattern: RegExp) => `${Number(code.match(pattern)?.[1].replace(/_/g, "")).toLocaleString("en-US")} PNK`;
  facts.push(pnk(/standard: ([\d_]+)n \* WEI/), pnk(/high: ([\d_]+)n \* WEI/), pnk(/AGENT_REWARD_CAP = ([\d_]+)n/));
  // The season's first and last day; its end is exclusive.
  const [start, end] = [...live.matchAll(/Date\.UTC\((\d+), (\d+), (\d+)\)/g)].map(([, y, m, d]) => Date.UTC(+y, +m, +d));
  const day = (time: number) =>
    new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  facts.push(`from ${day(start)} to ${day(end - 1)} ${new Date(start).getUTCFullYear()} (UTC)`);
  for (const fact of facts) assert.ok(guide.includes(fact), `${fact} is missing from public/llms.txt`);
});

test("every data file the guide links to on this site is published", () => {
  const files = [...guide.matchAll(/https:\/\/rewards\.kleros\.io\/([\w-]+)\.json/g)].map(([, name]) => name);
  assert.equal(files.length, 3);
  for (const name of files) {
    const found = ["", "-index"].some((end) => existsSync(new URL(`../src/assets/${name}${end}.json`, import.meta.url)));
    assert.ok(found, `/${name}.json is not published`);
  }
});
