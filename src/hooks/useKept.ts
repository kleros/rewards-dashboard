import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const kept = new Map<string, unknown>();

// State that is still there when Back returns to this history entry: a search,
// a sort, a page number. A new visit starts from `initial`.
export function useKept<T>(name: string, initial: T) {
  const { key } = useLocation();
  const id = `${key}:${name}`;
  const [value, setValue] = useState<T>(() => (kept.has(id) ? (kept.get(id) as T) : initial));
  useEffect(() => {
    kept.set(id, value);
  }, [id, value]);
  return [value, setValue] as const;
}
