import { useCallback, useEffect, useRef } from "react";
import { useNavigationType, useSearchParams } from "react-router-dom";

import { coversMonth } from "utils/format";
import { scrollToElement } from "utils/scroll";

// What a program page shows, kept in the URL so every view can be linked to and
// the Back button works: all months, all recipients (?view=recipients), or one
// month's recipients (?month=2026-11).
export type Scope = { view: "months" } | { view: "recipients" } | { view: "month"; month: string };

export function scopeFrom(params: URLSearchParams, months: string[] | null): Scope {
  const month = params.get("month");
  // A month with no data (a mistyped link, or a month that disappeared on
  // Retry) falls back to all months rather than showing an empty one.
  // February 2021 opens the payout that combined it with January.
  if (month !== null) {
    const label = months === null ? month : months.find((candidate) => coversMonth(candidate, month));
    if (label !== undefined) return { view: "month", month: label };
  }
  return { view: params.get("view") === "recipients" ? "recipients" : "months" };
}

export function useScope(months: string[] | null) {
  const [params, setParams] = useSearchParams();
  const scope = scopeFrom(params, months);
  const explorer = useRef<HTMLDivElement>(null);
  const navigationType = useNavigationType();
  const key = scope.view === "month" ? scope.month : scope.view;
  const shown = useRef(key);

  // Opening a view brings it on screen; going Back leaves the scroll alone.
  useEffect(() => {
    if (shown.current === key) return;
    shown.current = key;
    if (navigationType !== "POP") scrollToElement(explorer.current);
    // What was pressed can be gone with the old view (a chart, a table row). The
    // new view's heading takes the focus then, so the keyboard carries on from it.
    if (document.activeElement === document.body) {
      explorer.current?.querySelector("h2")?.focus({ preventScroll: true });
    }
  }, [key, navigationType]);

  const open = useCallback(
    (next: Scope) =>
      setParams((current) => {
        const updated = new URLSearchParams(current);
        updated.delete("month");
        updated.delete("view");
        if (next.view === "month") updated.set("month", next.month);
        if (next.view === "recipients") updated.set("view", "recipients");
        return updated;
      }),
    [setParams]
  );

  // The month the link asked for, when there is nothing to show for it.
  const unknownMonth = months !== null && scope.view !== "month" ? params.get("month") : null;
  return { scope, open, explorer, unknownMonth };
}
