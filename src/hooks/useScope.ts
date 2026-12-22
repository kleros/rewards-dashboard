import { useCallback, useEffect, useRef } from "react";
import { useNavigationType, useSearchParams } from "react-router-dom";

import { scrollToElement } from "utils/scroll";

// What a program page shows, kept in the URL so every view can be linked to and
// the Back button works: all months, all recipients (?view=recipients), or one
// month's recipients (?month=2026-11).
export type Scope = { view: "months" } | { view: "recipients" } | { view: "month"; month: string };

export function scopeFrom(params: URLSearchParams, months: string[] | null): Scope {
  const month = params.get("month");
  // A month with no data (a mistyped link, or a month that disappeared on
  // Retry) falls back to all months rather than showing an empty one.
  if (month !== null && (months === null || months.includes(month))) return { view: "month", month };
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

  return { scope, open, explorer };
}
