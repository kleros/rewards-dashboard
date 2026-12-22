// Neutral ink on quiet surfaces, muted color for data, with Kleros purple (#4D00B4) kept for what can
// be acted on and blue for links ("purple at the core, blue on details", from
// the Kleros design system). Text tokens meet WCAG AA on every surface here.
export const lightTheme = {
  name: "light",

  // Surfaces, back to front
  canvas: "#FAF9FB",
  surface: "#FFFFFF",
  sunken: "#F4F2F6",
  hover: "#F8F6FB",
  active: "#F0ECF6",

  // Ink
  text: "#1D1926",
  textSoft: "#565062",
  textFaint: "#6D6679",

  // Lines
  line: "#EBE8EF",
  lineStrong: "#D6D1DD",

  // Actions
  accent: "#4D00B4",
  accentHover: "#6309D6",
  accentSoft: "#F2EDFA",
  onAccent: "#FFFFFF",
  link: "#0069B8",

  // Chart series. Each program keeps its own color everywhere; a program's
  // second and third series are amber and plum, except the PoH stake bonus,
  // which takes staking's violet. Every set that appears
  // together passes the dataviz checks (lightness, chroma, color-vision
  // separation, contrast) on this theme's surface, 2026-12-22.
  staking: "#6F5DB9",
  curate: "#2F99C0",
  poh: "#C86B82",
  agents: "#3B8A6C",
  seriesB: "#A87520",
  seriesC: "#864A81",
  chartGrid: "#F0EDF3",

  // States: ink and wash
  success: "#17703A",
  successWash: "#E6F5EB",
  warning: "#8A5300",
  warningWash: "#FDF2DD",
  error: "#BE1E37",
  errorWash: "#FDEBEE",
  info: "#0062AB",
  infoWash: "#E5F2FC",

  shadowRaised: "0 2px 6px rgba(29, 25, 38, 0.05), 0 20px 48px -16px rgba(29, 25, 38, 0.20)",
};

export type Theme = typeof lightTheme;

export const darkTheme: Theme = {
  name: "dark",

  canvas: "#0F0E13",
  surface: "#16141B",
  sunken: "#1E1B25",
  hover: "#1C1A23",
  active: "#282431",

  text: "#EFEDF3",
  textSoft: "#B4AEBF",
  textFaint: "#968FA3",

  line: "#26232E",
  lineStrong: "#3D3848",

  accent: "#B9A5F2",
  accentHover: "#CBBCF7",
  accentSoft: "#262036",
  onAccent: "#17122A",
  link: "#6CBFFF",

  staking: "#7E66CA",
  curate: "#48A1C6",
  poh: "#CB6E85",
  agents: "#4A9E7F",
  seriesB: "#B9883C",
  seriesC: "#8F4D89",
  chartGrid: "#211E28",

  success: "#6FD693",
  successWash: "#14291C",
  warning: "#F2BC62",
  warningWash: "#2F2410",
  error: "#FF8A9A",
  errorWash: "#35161D",
  info: "#7CC4FF",
  infoWash: "#11263A",

  shadowRaised: "0 20px 56px -12px rgba(0, 0, 0, 0.65)",
};
