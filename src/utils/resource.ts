import { useEffect, useSyncExternalStore } from "react";

import type { ProgressState } from "utils/fetchSnapshots";

// Each program's data is loaded once per visit and shared by every page that
// shows it, so moving between pages never downloads the same snapshots twice.

export type Phase = "fetching" | "done" | "error";

export interface ResourceState<T> {
  phase: Phase;
  progress: ProgressState;
  errors: string[];
  data: T | null;
}

export interface Loaded<T> {
  data: T;
  errors?: string[]; // parts that could not be loaded, when the rest can still be shown
}

// Thrown by a loader that has several things to say about why it failed.
export class LoadError extends Error {
  constructor(public readonly errors: string[]) {
    super(errors[0] ?? "Could not load the data.");
  }
}

const IDLE_PROGRESS: ProgressState = { done: 0, total: 0, current: "", startTime: 0 };

export interface Resource<T> {
  get: () => ResourceState<T>;
  subscribe: (listener: () => void) => () => void;
  ensure: () => void; // load unless it is loaded, loading, or still fresh
  reload: () => void;
}

export function createResource<T>(
  load: (report: (progress: ProgressState) => void) => Promise<Loaded<T>>,
  // Data read live from a subgraph is loaded again on the next page visit once
  // it is this old. Snapshots are immutable and need no such limit.
  { maxAgeMs = Number.POSITIVE_INFINITY, now = Date.now }: { maxAgeMs?: number; now?: () => number } = {}
): Resource<T> {
  let state: ResourceState<T> = { phase: "fetching", progress: IDLE_PROGRESS, errors: [], data: null };
  let loading = false;
  let loadedAt: number | null = null;
  const listeners = new Set<() => void>();

  const set = (next: Partial<ResourceState<T>>) => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  };

  // A refresh of data that has only grown old happens out of sight. If it fails,
  // or loses a part the data already here has, that data stays, to be refreshed
  // on the next visit.
  async function reload(quiet = false) {
    if (loading) return;
    loading = true;
    const before = state;
    if (!quiet) set({ phase: "fetching", errors: [], progress: IDLE_PROGRESS });
    try {
      const { data, errors = [] } = await load((progress) => !quiet && set({ progress }));
      if (quiet && errors.length > 0 && before.errors.length === 0) return;
      loadedAt = now();
      set({ phase: "done", data, errors });
    } catch (error) {
      if (before.data !== null) {
        set({ phase: "done", data: before.data, errors: before.errors });
        return;
      }
      const errors =
        error instanceof LoadError ? error.errors : [error instanceof Error ? error.message : "unknown error"];
      set({ phase: "error", errors });
    } finally {
      loading = false;
    }
  }

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    ensure: () => {
      if (loadedAt === null) void reload();
      else if (now() - loadedAt > maxAgeMs) void reload(true);
    },
    reload: () => void reload(),
  };
}

// With `enabled` false it only watches: whatever another page loaded shows, but
// nothing is loaded for this one.
export function useResource<T>(resource: Resource<T>, enabled = true): ResourceState<T> & { retry: () => void } {
  const state = useSyncExternalStore(resource.subscribe, resource.get);
  useEffect(() => {
    if (enabled) resource.ensure();
  }, [resource, enabled]);
  return { ...state, retry: resource.reload };
}
