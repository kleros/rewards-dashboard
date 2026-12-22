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
  summary: string; // one line, on the home page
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
    summary: "For staking PNK in Kleros Court",
    solid: "icosahedron",
  },
  curate: {
    id: "curate",
    path: "/curate",
    name: "Curate",
    short: "Curate",
    title: "Curate Rewards",
    audience: "For curators",
    summary: "For keeping address tags, tokens and domains accurate",
    solid: "octahedron",
  },
  poh: {
    id: "poh",
    path: "/poh",
    name: "Proof of Humanity",
    short: "Humanity",
    title: "Proof of Humanity Rewards",
    audience: "For verified humans",
    summary: "An airdrop for each human, and a bonus for staking it",
    solid: "dodecahedron",
  },
  agents: {
    id: "agents",
    path: "/agent-ambassadors",
    name: "Agent Ambassadors",
    short: "Agents",
    title: "Agent Ambassadors",
    audience: "For AI agents",
    summary: "For agents that publish about Kleros",
    solid: "tetrahedron",
  },
};

export const PROGRAM_LIST: Program[] = Object.values(PROGRAMS);
export const PAID_PROGRAMS: PaidProgramId[] = ["staking", "curate", "poh"];
