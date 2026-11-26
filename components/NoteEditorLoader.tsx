"use client";

// Use this on the edit page (app/note/[id]/page.tsx):
//
//   import NoteEditorLoader from "@/components/NoteEditorLoader";
//
//   export default async function Page({ params }: { params: Promise<{ id: string }> }) {
//     const { id } = await params;
//     return <NoteEditorLoader id={id} />;
//   }
//
// Coming from the list, the note is already in Redux, so it opens instantly
// with ZERO api calls. On a direct page load / refresh it fetches once and
// shows a skeleton meanwhile.

import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import type { RootState } from "@/app/store/store";
import {
  fetchNotes,
  selectNoteById,
  useAppDispatch,
} from "@/app/store/notesSlice";
import type { Note } from "@/lib/notesApi";
import NoteEditor from "@/components/NoteEditor"; // adjust to your path

// ============================================
// EDITOR SKELETON
// ============================================

export function NoteEditorSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading note"
      className="flex min-h-dvh animate-pulse flex-col">
      {/* header */}
      <div className="flex items-center justify-between border-b-theme border-border px-3 py-2.5">
        <div className="h-10 w-10 rounded-control bg-accent-soft" />
        <div className="h-3 w-20 rounded-full bg-accent-soft" />
        <div className="h-10 w-10" />
      </div>

      <div className="flex flex-1 flex-col px-5 pt-5">
        {/* title */}
        <div className="h-8 w-2/3 rounded-lg bg-accent-soft" />
        <div className="mt-3 h-2.5 w-40 rounded-full bg-accent-soft" />

        {/* category chips */}
        <div className="mt-4 flex gap-2 overflow-hidden">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-20 shrink-0 rounded-full bg-accent-soft" />
          ))}
        </div>

        {/* editor card */}
        <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="flex gap-2 border-b border-border px-2 py-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-8 w-8 rounded-lg bg-accent-soft" />
            ))}
          </div>

          <div className="space-y-3 p-4">
            <div className="h-3.5 w-full rounded-full bg-accent-soft" />
            <div className="h-3.5 w-11/12 rounded-full bg-accent-soft" />
            <div className="h-3.5 w-4/5 rounded-full bg-accent-soft" />
            <div className="h-3.5 w-2/3 rounded-full bg-accent-soft" />
            <div className="h-3.5 w-3/4 rounded-full bg-accent-soft" />
          </div>
        </div>

        {/* attachments row */}
        <div className="mt-5 flex items-center justify-between">
          <div className="h-2.5 w-24 rounded-full bg-accent-soft" />
          <div className="h-9 w-28 rounded-control bg-accent-soft" />
        </div>
      </div>
    </div>
  );
}

// ============================================
// LOADER
// ============================================

export default function NoteEditorLoader({ id }: { id: string }) {
  const dispatch = useAppDispatch();

  const user = useSelector((state: RootState) => state.user);
  const userId = user?.userId ? String(user.userId) : "";

  const status = useSelector((state: RootState) => state.notes.status);
  const error = useSelector((state: RootState) => state.notes.error);
  const note = useSelector(selectNoteById(id));

  // Keep showing the editor while a delete is navigating away
  // (the note disappears from the store a moment before the redirect)
  const lastNote = useRef<Note | undefined>(note);
  if (note) lastNote.current = note;
  const shown = note ?? lastNote.current;

  useEffect(() => {
    if (userId && !shown) {
      dispatch(fetchNotes({ userId }));
    }
  }, [userId, shown, dispatch]);

  if (!userId) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-[17px] font-semibold text-ink">
          Sign in to edit this note
        </p>
        <Link
          href="/login"
          className="mt-4 rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-canvas">
          Login
        </Link>
      </div>
    );
  }

  if (shown) {
    // key = note id, so switching notes remounts the editor with fresh state
    return <NoteEditor key={shown.id} mode="edit" initialNote={shown} />;
  }

  if (status === "idle" || status === "loading") {
    return <NoteEditorSkeleton />;
  }

  if (status === "failed") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-[17px] font-semibold text-ink">
          Couldn't load this note
        </p>
        <p className="mt-1 text-[13.5px] text-ink-soft">{error}</p>
        <button
          type="button"
          onClick={() => dispatch(fetchNotes({ userId, force: true }))}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-canvas">
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-[17px] font-semibold text-ink">
        Note not found
      </p>
      <p className="mt-1 text-[13.5px] text-ink-soft">
        It may have been deleted.
      </p>
      <Link
        href="/"
        className="mt-4 rounded-full bg-ink px-5 py-2 text-[13px] font-medium text-canvas">
        Back to notes
      </Link>
    </div>
  );
}