import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { HEADER_HEIGHT } from "styles/global";
import { wholeColumnWidth } from "utils/table";

// What a table that scrolls sideways needs to know: whether it has columns out
// of sight on either side, how wide each column is, and whether its headings
// are under the app bar. The scroll offset and the sizes go to CSS (--scrolled,
// --pinned, --view, --head), so scrolling draws nothing again.
export function useTableScroll(wholeColumns: boolean, rows: unknown) {
  const edge = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const measured = useRef(""); // the widths of the box and the table, as measure left them
  const frame = useRef(0);
  const [before, setBefore] = useState(false);
  const [after, setAfter] = useState(false);
  const [headHidden, setHeadHidden] = useState(false);
  const [widths, setWidths] = useState<number[]>([]);

  const onScroll = useCallback(() => {
    const box = scroller.current;
    if (!box || !edge.current) return;
    const scrolls = getComputedStyle(box).overflowX === "auto";
    // Safari reports offsets past either end while it bounces.
    const left = Math.max(0, Math.min(box.scrollLeft, box.scrollWidth - box.clientWidth));
    edge.current.style.setProperty("--scrolled", `${left}px`);
    setBefore(scrolls && left > 2);
    setAfter(scrolls && left + box.clientWidth < box.scrollWidth - 2);
  }, []);

  const measure = useCallback(() => {
    const box = scroller.current;
    const cells = [...(box?.querySelectorAll<HTMLElement>("thead th") ?? [])];
    if (!box || cells.length === 0) return;
    const width = (cell: HTMLElement) => cell.getBoundingClientRect().width;

    // A browser that snaps while the widths change stops at the wrong place, and
    // Safari keeps the stops of the old widths. So snapping starts after they are drawn.
    const left = box.scrollLeft;
    box.style.scrollSnapType = "none";
    for (const cell of cells) cell.style.minWidth = "";
    if (wholeColumns && box.scrollWidth > box.clientWidth) {
      const [first, ...others] = cells.map(width);
      const each = wholeColumnWidth(box.clientWidth - first, others);
      if (each !== null) for (const cell of cells.slice(1)) cell.style.minWidth = `${each}px`;
    }
    if (box.scrollLeft !== left) box.scrollLeft = left;
    measured.current = `${box.clientWidth} ${box.scrollWidth}`;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(() => {
        box.style.scrollSnapType = wholeColumns ? "x mandatory" : "";
      });
    });

    const now = cells.map(width);
    edge.current?.style.setProperty("--pinned", `${now[0]}px`);
    edge.current?.style.setProperty("--view", `${box.clientWidth}px`);
    edge.current?.style.setProperty("--head", `${cells[0].offsetHeight}px`);
    setWidths((old) => (old.length === now.length && old.every((w, i) => Math.abs(w - now[i]) < 0.1) ? old : now));
    onScroll();
  }, [wholeColumns, onScroll]);

  // Any new row can change the widths. Nothing else does, so not on every
  // render: a swipe causes some, and must not be interrupted.
  useLayoutEffect(measure, [measure, rows]);

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let queued = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => {
        if (measured.current !== `${box.clientWidth} ${box.scrollWidth}`) measure();
      });
    });
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(queued);
      cancelAnimationFrame(frame.current);
      box.removeEventListener("scroll", onScroll);
    };
  }, [measure, onScroll]);

  useEffect(() => {
    const update = () => setHeadHidden((edge.current?.getBoundingClientRect().top ?? Infinity) < HEADER_HEIGHT);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // To the next columns that aren't in sight.
  const next = useCallback(() => {
    const box = scroller.current;
    if (!box) return;
    const pinned = box.querySelector("thead th")?.getBoundingClientRect().width ?? 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollBy({ left: box.clientWidth - pinned, behavior: still ? "auto" : "smooth" });
  }, []);

  return { edge, scroller, before, after, widths, headHidden, next };
}
