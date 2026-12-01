"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SORT, type SortKey, type SortOptions } from "./notesFilter";

const SORT_KEYS: SortKey[] = ["updated", "created", "title"];

// UI preference only (no note content), so localStorage is fine here.
const STORAGE_KEY = "marginalia.noteSort.v1";

function parse(raw: string | null): SortOptions | null {
  if (!raw) return null;

  try {
    const value = JSON.parse(raw);

    if (
      SORT_KEYS.includes(value?.sort) &&
      typeof value?.pinnedFirst === "boolean"
    ) {
      return { sort: value.sort, pinnedFirst: value.pinnedFirst };
    }
  } catch {
    // fall through
  }

  return null;
}

export function useNoteSort(): [SortOptions, (next: SortOptions) => void] {
  const [sort, setSortState] = useState<SortOptions>(DEFAULT_SORT);

  // Read after mount so server and client render the same first paint
  useEffect(() => {
    try {
      const saved = parse(window.localStorage.getItem(STORAGE_KEY));
      if (saved) setSortState(saved);
    } catch {
      // storage unavailable: keep the default
    }
  }, []);

  const setSort = useCallback((next: SortOptions) => {
    setSortState(next);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore: the choice still works for this session
    }
  }, []);

  return [sort, setSort];
}