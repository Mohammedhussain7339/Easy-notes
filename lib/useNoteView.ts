"use client";

import { useCallback, useEffect, useState } from "react";

export type NoteView =
  | "list" // one card per row
  | "grid" // equal-height tiles, 2-3 columns
  | "compact" // one line per note
  | "masonry" // tiles with natural heights (Pinterest style)
  | "timeline" // grouped by date
  | "category"; // grouped by category

export const NOTE_VIEWS: NoteView[] = [
  "list",
  "grid",
  "compact",
  "masonry",
  "timeline",
  "category",
];

// UI preference only (no note content), so localStorage is fine here.
const STORAGE_KEY = "marginalia.noteView.v1";

function isNoteView(value: unknown): value is NoteView {
  return NOTE_VIEWS.includes(value as NoteView);
}

export function useNoteView(): [NoteView, (view: NoteView) => void] {
  const [view, setViewState] = useState<NoteView>("list");

  // Read after mount so server and client render the same first paint
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isNoteView(saved)) setViewState(saved);
    } catch {
      // storage unavailable: keep the default
    }
  }, []);

  const setView = useCallback((next: NoteView) => {
    setViewState(next);

    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore: the choice still works for this session
    }
  }, []);

  return [view, setView];
}
