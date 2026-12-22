import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// A new page starts at the top, and Back returns to where the reader was. The
// browser's own version gives up here: it runs before React has drawn the page.
export function useScrollPosition() {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const shown = useRef({ key, pathname });

  useEffect(() => {
    window.history.scrollRestoration = "manual";
  }, []);

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { key, pathname };
    if (before.key !== key) {
      const saved = positions.current.get(key);
      if (navigationType === "POP" && saved !== undefined) window.scrollTo(0, saved);
      else if (before.pathname !== pathname) window.scrollTo(0, 0);
    }
    // A page left without scrolling has a position to come back to as well.
    if (!positions.current.has(key)) positions.current.set(key, window.scrollY);
    const save = () => positions.current.set(key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [key, pathname, navigationType]);
}
