import { FETCH_CONCURRENCY } from "consts/index";

export interface ProgressState {
  done: number;
  total: number;
  current: string;
  startTime: number;
}

export interface FetchOptions {
  retries?: number; // attempts per file, 3 by default
  timeoutMs?: number; // per attempt, body included; none by default
}

export async function fetchJson(url: string, retries = 3, timeoutMs?: number): Promise<unknown> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, timeoutMs === undefined ? undefined : { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      const timedOut = err instanceof Error && err.name === "TimeoutError";
      if (i === retries - 1) throw timedOut ? new Error(`no answer within ${Math.round((timeoutMs ?? 0) / 1000)} s`) : err;
      await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
  throw new Error("unreachable");
}

interface FetchItem {
  url: string;
  progressLabel: string;
}

// Fetch every item's JSON with limited concurrency, reporting progress as we go.
// Failures don't abort the run; they come back in `errors`.
export async function fetchAllWithProgress<T extends FetchItem>(
  items: T[],
  onProgress: (progress: ProgressState) => void,
  { retries = 3, timeoutMs }: FetchOptions = {}
): Promise<{ results: { item: T; data: unknown }[]; errors: string[]; failed: T[] }> {
  const total = items.length;
  const startTime = Date.now();
  onProgress({ done: 0, total, current: "Starting...", startTime });

  // Workers take the next file as soon as they are free, so one slow file never
  // holds the others back. Results and errors keep the order of `items`.
  const settled: ({ data: unknown } | { error: string } | undefined)[] = new Array(total);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < total) {
      const index = next++;
      const item = items[index];
      try {
        settled[index] = { data: await fetchJson(item.url, retries, timeoutMs) };
      } catch (err) {
        settled[index] = { error: err instanceof Error ? err.message : "unknown error" };
      }
      done++;
      onProgress({ done, total, current: item.progressLabel, startTime });
    }
  }
  await Promise.all(Array.from({ length: Math.min(FETCH_CONCURRENCY, total) }, worker));

  const results: { item: T; data: unknown }[] = [];
  const errors: string[] = [];
  const failed: T[] = [];
  settled.forEach((outcome, index) => {
    if (!outcome) return;
    if ("data" in outcome) results.push({ item: items[index], data: outcome.data });
    else {
      errors.push(`${items[index].progressLabel}: ${outcome.error}`);
      failed.push(items[index]);
    }
  });

  return { results, errors, failed };
}
