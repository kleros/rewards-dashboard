import { createGlobalStyle } from "styled-components";

export const HEADER_HEIGHT = 64;
export const NARROW = "@media (max-width: 760px)";
// Below this the widest tables no longer fit the page and scroll inside their card.
export const TABLE_SCROLLS = "@media (max-width: 1200px)";
export const NARROW_QUERY = "(max-width: 760px)";

export const GlobalStyle = createGlobalStyle`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  html {
    background: ${({ theme }) => theme.canvas};
    color-scheme: ${({ theme }) => theme.name};
    scrollbar-gutter: stable;
    /* Whatever is scrolled to clears the app bar. */
    scroll-padding-top: ${HEADER_HEIGHT + 20}px;
    -webkit-text-size-adjust: 100%;
  }

  body {
    background: ${({ theme }) => theme.canvas};
    color: ${({ theme }) => theme.text};
    font-family: "Hanken Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 15px;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  h1, h2, h3 {
    line-height: 1.15;
    letter-spacing: -0.02em;
    font-weight: 650;
    text-wrap: balance;
  }

  p {
    text-wrap: pretty;
  }

  button, input {
    font: inherit;
    color: inherit;
  }

  a {
    color: ${({ theme }) => theme.link};
    text-decoration: none;
    text-underline-offset: 3px;
  }

  a:hover {
    text-decoration: underline;
  }

  :focus-visible {
    outline: 2px solid ${({ theme }) => theme.accent};
    outline-offset: 2px;
    border-radius: 6px;
  }

  ::selection {
    background: ${({ theme }) => theme.accent};
    color: ${({ theme }) => theme.onAccent};
  }

  dialog {
    margin: auto;
    border: none;
    color: inherit;
  }

  dialog::backdrop {
    background: rgba(18, 14, 26, 0.4);
  }

  @keyframes rise {
    from { opacity: 0; transform: translateY(8px); }
  }

  @keyframes pulse {
    50% { opacity: 0.45; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-delay: 0ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
`;
