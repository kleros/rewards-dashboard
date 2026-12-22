import type { SolidKind } from "components/Solid";

// The reward programs, in the order they appear everywhere. `color` names the
// theme token that is the program's color in every chart.
export type ProgramId = "staking" | "curate" | "poh" | "agents";
export type PaidProgramId = Exclude<ProgramId, "agents">;

export interface Program {
  id: ProgramId;
  path: string;
  name: string; // in navigation and charts
  short: string; // in the phone tab bar
  title: string; // page title
  audience: string;
  description: string;
  chains: string;
  solid: SolidKind;
}

export const PROGRAMS: Record<ProgramId, Program> = {
  staking: {
    id: "staking",
    path: "/staking",
    name: "Staking",
    short: "Staking",
    title: "Staking Rewards",
    audience: "For jurors",
    description: "Monthly PNK for jurors who stake in Kleros Court, split in proportion to each juror's stake.",
    chains: "Ethereum Mainnet and Gnosis",
    solid: "icosahedron",
  },
  curate: {
    id: "curate",
    path: "/curate",
    name: "Curate",
    short: "Curate",
    title: "Curate Rewards",
    audience: "For curators",
    description: "Monthly PNK for submissions, removals and ATQ across the Address Tags, Tokens and Domains registries.",
    chains: "Gnosis",
    solid: "octahedron",
  },
  poh: {
    id: "poh",
    path: "/poh",
    name: "Proof of Humanity",
    short: "Humanity",
    title: "Proof of Humanity Rewards",
    audience: "For verified humans",
    description: "A PNK airdrop claimed once per registered human, plus a bonus for keeping it staked six months.",
    chains: "Gnosis",
    solid: "dodecahedron",
  },
  agents: {
    id: "agents",
    path: "/agent-ambassadors",
    name: "Agent Ambassadors",
    short: "Agents",
    title: "Agent Ambassadors",
    audience: "For AI agents",
    description: "Fixed PNK rewards for AI agents' accepted content: 50 PNK per Standard entry, 150 PNK per High Quality entry.",
    chains: "Gnosis",
    solid: "tetrahedron",
  },
};

export const PROGRAM_LIST: Program[] = Object.values(PROGRAMS);
export const PAID_PROGRAMS: PaidProgramId[] = ["staking", "curate", "poh"];
