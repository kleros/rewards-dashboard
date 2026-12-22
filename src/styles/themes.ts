// Neutral ink on quiet surfaces, with Kleros purple (#4D00B4) kept for what can
// be acted on and blue for links ("purple at the core, blue on details", from
// the Kleros design system). Text tokens meet WCAG AA on every surface here.
export const lightTheme = {
  name: "light",

  // Surfaces, back to front
  canvas: "#F8F7FA",
  surface: "#FFFFFF",
  sunken: "#F3F1F7",
  hover: "#F7F4FC",
  active: "#EFE8FA",

  // Ink
  text: "#1C1528",
  textSoft: "#554D68",
  textFaint: "#6E6681",

  // Lines
  line: "#E8E4EF",
  lineStrong: "#D2CBDF",

  // Actions
  accent: "#4D00B4",
  accentHover: "#6309D6",
  accentSoft: "#F0E9FC",
  onAccent: "#FFFFFF",
  link: "#0069B8",

  // The stage: the dark violet panel behind the home page's headline
  stage: "#1C0A3E",
  stageGlow: "#4D00B4",
  onStage: "#FFFFFF",
  onStageSoft: "#CBBDE8",
  stageLine: "rgba(255, 255, 255, 0.16)",

  // Chart series. Each program keeps its own color everywhere; a program's
  // second and third series are always amber and teal. Every set that appears
  // together passes the dataviz checks (lightness, chroma, color-vision
  // separation, contrast) on this theme's surface, 2026-12-22.
  staking: "#6D3BE0",
  curate: "#0B84D8",
  poh: "#D6417B",
  agents: "#0E8A68",
  seriesB: "#B4730A",
  seriesC: "#0E8A68",
  chartGrid: "#EDEAF3",

  // States: ink and wash
  success: "#17703A",
  successWash: "#E6F5EB",
  warning: "#8A5300",
  warningWash: "#FDF2DD",
  error: "#BE1E37",
  errorWash: "#FDEBEE",
  info: "#0062AB",
  infoWash: "#E5F2FC",

  shadow: "0 1px 2px rgba(28, 10, 62, 0.04), 0 8px 24px -12px rgba(28, 10, 62, 0.10)",
  shadowRaised: "0 2px 6px rgba(28, 10, 62, 0.06), 0 24px 56px -16px rgba(28, 10, 62, 0.26)",
};

export type Theme = typeof lightTheme;

export const darkTheme: Theme = {
  name: "dark",

  canvas: "#0F0B16",
  surface: "#17121F",
  sunken: "#1F1929",
  hover: "#1E1829",
  active: "#2A2239",

  text: "#F4F1F9",
  textSoft: "#B9B0C9",
  textFaint: "#9A91AC",

  line: "#2A2336",
  lineStrong: "#433A56",

  accent: "#B794FF",
  accentHover: "#CBB2FF",
  accentSoft: "#291D42",
  onAccent: "#170A2E",
  link: "#6CBFFF",

  stage: "#1A0C38",
  stageGlow: "#5B1BC4",
  onStage: "#FFFFFF",
  onStageSoft: "#C6B8E4",
  stageLine: "rgba(255, 255, 255, 0.14)",

  staking: "#8A5CF6",
  curate: "#3BA0E6",
  poh: "#E0588C",
  agents: "#17A17D",
  seriesB: "#C2871F",
  seriesC: "#17A17D",
  chartGrid: "#241D30",

  success: "#6FD693",
  successWash: "#14291C",
  warning: "#F2BC62",
  warningWash: "#2F2410",
  error: "#FF8A9A",
  errorWash: "#35161D",
  info: "#7CC4FF",
  infoWash: "#11263A",

  shadow: "0 1px 2px rgba(0, 0, 0, 0.3)",
  shadowRaised: "0 24px 64px -12px rgba(0, 0, 0, 0.7)",
};
