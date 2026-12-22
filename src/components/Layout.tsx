import { Suspense, useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import styled from "styled-components";

import logoUrl from "assets/logo.svg";
import { PROGRAM_LIST } from "consts/programs";
import { useScrollPosition } from "hooks/useScrollPosition";
import { HEADER_HEIGHT } from "styles/global";

import CommandMenu from "./CommandMenu";
import ErrorBoundary from "./ErrorBoundary";
import { HomeIcon, MoonIcon, SearchIcon, SunIcon } from "./Icons";
import { SearchContext } from "./SearchContext";
import ProgramLogo from "./ProgramLogo";

const PHONE = "@media (max-width: 860px)";
// Too narrow for the search button's label beside the site's name.
const SMALL_PHONE = "@media (max-width: 480px)";

const Container = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;

  ${PHONE} {
    padding-bottom: calc(60px + env(safe-area-inset-bottom));
  }
`;

const SkipLink = styled.a`
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 200;
  padding: 10px 16px;
  border-radius: 10px;
  font-weight: 600;
  color: ${({ theme }) => theme.onAccent};
  background: ${({ theme }) => theme.accent};
  transform: translateY(-80px);

  &:focus {
    transform: none;
  }
`;

const Header = styled.header`
  position: sticky;
  top: 0;
  z-index: 50;
  background: ${({ theme }) => theme.canvas}e6;
  backdrop-filter: blur(14px) saturate(1.4);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  border-bottom: 1px solid ${({ theme }) => theme.line};
`;

const Inner = styled.div`
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;

  @media (max-width: 760px) {
    padding: 0 16px;
  }
`;

const Bar = styled(Inner)`
  display: flex;
  align-items: center;
  gap: 8px;
  height: ${HEADER_HEIGHT}px;
`;

const Brand = styled(Link)`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-right: 20px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
  color: ${({ theme }) => theme.text};

  @media (max-width: 360px) {
    margin-right: 0;
    font-size: 15px;
  }

  &:hover {
    text-decoration: none;
  }

  i {
    flex-shrink: 0;
    width: 26px;
    height: 24px;
    background: ${({ theme }) => theme.accent};
    mask: url("${logoUrl}") center / contain no-repeat;
    -webkit-mask: url("${logoUrl}") center / contain no-repeat;
  }
`;

const Nav = styled.nav`
  display: flex;
  gap: 2px;
  margin-right: auto;

  a {
    display: flex;
    align-items: center;
    height: 36px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 550;
    white-space: nowrap;
    color: ${({ theme }) => theme.textSoft};
    transition: background 0.15s ease, color 0.15s ease;

    &:hover {
      text-decoration: none;
      color: ${({ theme }) => theme.text};
      background: ${({ theme }) => theme.active};
    }

    &.active {
      color: ${({ theme }) => theme.accent};
      background: ${({ theme }) => theme.accentSoft};
    }
  }

  ${PHONE} {
    display: none;
  }
`;

const Search = styled.button`
  display: flex;
  align-items: center;
  gap: 9px;
  height: 38px;
  padding: 0 8px 0 12px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  white-space: nowrap;
  color: ${({ theme }) => theme.textSoft};
  background: ${({ theme }) => theme.surface};
  border: 1px solid ${({ theme }) => theme.lineStrong};
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.textFaint};
  }

  kbd {
    padding: 2px 6px;
    border-radius: 5px;
    font: inherit;
    font-size: 12px;
    color: ${({ theme }) => theme.textFaint};
    background: ${({ theme }) => theme.sunken};
  }

  ${PHONE} {
    margin-left: auto;
    padding-right: 12px;

    kbd {
      display: none;
    }
  }

  ${SMALL_PHONE} {
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    background: none;

    svg {
      width: 19px;
      height: 19px;
    }

    span {
      display: none;
    }
  }
`;

const ThemeButton = styled.button`
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border: none;
  border-radius: 10px;
  background: none;
  cursor: pointer;
  color: ${({ theme }) => theme.textSoft};

  &:hover {
    color: ${({ theme }) => theme.text};
    background: ${({ theme }) => theme.active};
  }

  ${SMALL_PHONE} {
    width: 44px;
    height: 44px;
    margin: 0 -10px 0 -8px;
  }
`;

// Phones get the programs as a tab bar at the thumb instead of a wrapped menu.
const TabBar = styled.nav`
  display: none;

  ${PHONE} {
    position: fixed;
    inset: auto 0 0;
    z-index: 50;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding-bottom: env(safe-area-inset-bottom);
    background: ${({ theme }) => theme.surface};
    border-top: 1px solid ${({ theme }) => theme.line};

    a {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      height: 60px;
      font-size: 11px;
      font-weight: 600;
      color: ${({ theme }) => theme.textFaint};

      &:hover {
        text-decoration: none;
      }

      &.active {
        color: ${({ theme }) => theme.accent};
      }
    }
  }
`;

// At least a screen tall, so the footer never jumps while a page loads.
const Main = styled.main`
  flex: 1 0 auto;
  min-height: calc(100vh - ${HEADER_HEIGHT}px);
  outline: none;
`;

const Page = styled(Inner)`
  padding-top: 40px;
  padding-bottom: 72px;
  animation: rise 0.3s ease;

  @media (max-width: 760px) {
    padding-top: 24px;
    padding-bottom: 40px;
  }
`;

const Footer = styled.footer`
  border-top: 1px solid ${({ theme }) => theme.line};
  font-size: 13px;
  color: ${({ theme }) => theme.textFaint};
`;

const FooterInner = styled(Inner)`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 24px;
  padding-top: 20px;
  padding-bottom: 20px;

  span:last-child {
    display: flex;
    gap: 20px;
  }
`;

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

interface LayoutProps {
  themeName: string;
  toggleTheme: () => void;
}

export default function Layout({ themeName, toggleTheme }: LayoutProps) {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const openSearch = useCallback((query = "") => {
    setMenuQuery(query);
    setMenuOpen(true);
  }, []);

  useScrollPosition();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMenuQuery("");
        setMenuOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Container>
      <SkipLink href="#main">Skip to content</SkipLink>
      <Header>
        <Bar>
          <Brand to="/">
            <i />
            Kleros Rewards
          </Brand>
          <Nav aria-label="Programs">
            {PROGRAM_LIST.map((program) => (
              <NavLink key={program.id} to={program.path}>
                {program.name}
              </NavLink>
            ))}
          </Nav>
          <Search type="button" onClick={() => openSearch()} aria-label="Find a wallet" aria-keyshortcuts="Meta+K Control+K">
            <SearchIcon size={15} />
            <span>Find a wallet</span>
            <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </Search>
          <ThemeButton
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${themeName === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${themeName === "dark" ? "light" : "dark"} theme`}
          >
            {themeName === "dark" ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </ThemeButton>
        </Bar>
      </Header>
      <Main id="main" tabIndex={-1}>
        <SearchContext.Provider value={openSearch}>
          <Page key={pathname}>
            <ErrorBoundary>
              <Suspense fallback={null}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </Page>
        </SearchContext.Provider>
      </Main>
      <Footer>
        <FooterInner>
          <span>Reward figures come from IPFS snapshots and subgraphs published by Kleros.</span>
          <span>
            <a href="/llms.txt">For AI agents</a>
            <a href="https://github.com/kleros/rewards-dashboard" target="_blank" rel="noreferrer">
              Source code
            </a>
            <a href="https://kleros.io" target="_blank" rel="noreferrer">
              kleros.io
            </a>
          </span>
        </FooterInner>
      </Footer>
      <TabBar aria-label="Sections">
        <NavLink to="/" end>
          <HomeIcon size={20} />
          Overview
        </NavLink>
        {PROGRAM_LIST.map((program) => (
          <NavLink key={program.id} to={program.path}>
            <ProgramLogo id={program.id} size={20} />
            {program.short}
          </NavLink>
        ))}
      </TabBar>
      <CommandMenu open={menuOpen} initialQuery={menuQuery} onClose={() => setMenuOpen(false)} />
    </Container>
  );
}
