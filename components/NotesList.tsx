"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Paperclip, Pin, Trash2, RefreshCw, ArrowRight } from "lucide-react";
import type { RootState } from "@/app/store/store";
import type { Note } from "@/lib/notesApi";
import { categoryStyle, excerpt, formatRelativeDate } from "@/lib/utils";
import {
  deleteNoteById,
  fetchNotes,
  notesReset,
  toggleNotePin,
  useAppDispatch,
} from "@/app/store/notesSlice";

// Keep old imports working: `import { getNotes } from "<this file>"`
export { getNotes } from "@/lib/notesApi";

// ============================================
// NOTE CARD
// ============================================

interface NoteCardProps {
  note: Note;
  onTogglePin: (id: string) => void;
  onDelete?: (id: string) => void;
  disabled?: boolean;
  index: number;
}

export default function NoteCard({
  note,
  onTogglePin,
  onDelete,
  disabled = false,
  index,
}: NoteCardProps) {
  const style = categoryStyle(note.category);
  const preview = excerpt(note.content, 108);
  const attachmentCount = note.attachments?.length ?? 0;

  return (
    <Link
      href={`/note/${note.id}`}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      className={`group relative block animate-fade-in overflow-hidden rounded-card border-theme border-border bg-surface shadow-card backdrop-blur-theme transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover active:translate-y-0 active:scale-[0.99] ${
        disabled ? "pointer-events-none opacity-60" : ""
      }`}
    >
      {/* Category spine tab */}
      <span
        aria-hidden
        className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-full ${style.tab}`}
      />

      {/* Dog-ear fold, appears on hover as a tactile paper detail */}
      <span
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 h-7 w-7 -translate-y-1 translate-x-1 bg-surface-solid opacity-0 shadow-card transition-all duration-200 [clip-path:polygon(100%_0,0_0,100%_100%)] group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
      />

      <div className="flex items-start gap-3 py-4 pl-6 pr-4">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span
              className={`text-[10.5px] font-mono font-medium uppercase tracking-wider ${style.text}`}
            >
              {note.category}
            </span>
            {note.pinned && (
              <Pin
                className="h-3 w-3 fill-current text-ink-faint"
                strokeWidth={0}
              />
            )}
          </div>
          <h3 className="truncate font-display text-[17px] font-semibold leading-snug text-ink">
            {note.title || "Untitled note"}
          </h3>
          <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-ink-soft">
            {preview || "No additional text"}
          </p>
          <p className="mt-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-ink-faint">
            {formatRelativeDate(note.updatedAt)}
            {attachmentCount > 0 && (
              <span className="flex items-center gap-1">
                <Paperclip className="h-3 w-3" strokeWidth={2} />
                {attachmentCount}
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-0.5">
          <button
            type="button"
            aria-label={note.pinned ? "Unpin note" : "Pin note"}
            aria-pressed={note.pinned}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTogglePin(note.id);
            }}
            className={`tap-scale flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-150 ${
              note.pinned
                ? "text-accent"
                : "text-ink-faint opacity-0 hover:bg-accent-soft hover:text-accent focus-visible:opacity-100 group-hover:opacity-100"
            }`}
          >
            <Pin
              className="h-[18px] w-[18px]"
              strokeWidth={2}
              fill={note.pinned ? "currentColor" : "none"}
            />
          </button>

          {onDelete && (
            <button
              type="button"
              aria-label="Delete note"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDelete(note.id);
              }}
              className="tap-scale flex h-9 w-9 items-center justify-center rounded-full text-ink-faint opacity-0 transition-colors duration-150 hover:bg-red-50 hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100"
            >
              <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

// ============================================
// LOADING SKELETON (matches card shape)
// ============================================

function NoteCardSkeleton({ index }: { index: number }) {
  return (
    <div
      aria-hidden
      style={{ animationDelay: `${index * 60}ms` }}
      className="relative animate-pulse overflow-hidden rounded-card border-theme border-border bg-surface py-4 pl-6 pr-4 shadow-card"
    >
      <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full bg-accent-soft" />
      <div className="h-2.5 w-16 rounded-full bg-accent-soft" />
      <div className="mt-3 h-4 w-2/3 rounded-full bg-accent-soft" />
      <div className="mt-3 h-3 w-full rounded-full bg-accent-soft" />
      <div className="mt-2 h-3 w-4/5 rounded-full bg-accent-soft" />
      <div className="mt-4 h-2.5 w-20 rounded-full bg-accent-soft" />
    </div>
  );
}

// ============================================
// NOTES LIST - reads from the Redux cache
// ============================================

export function NotesList() {
  const dispatch = useAppDispatch();

  const user = useSelector((state: RootState) => state.user);
  const userId = user?.userId ? String(user.userId) : "";

  const notes = useSelector((state: RootState) => state.notes.items);
  const status = useSelector((state: RootState) => state.notes.status);
  const error = useSelector((state: RootState) => state.notes.error);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  // ----------------------------------------
  // GET: the slice skips the call while the cache is fresh
  // ----------------------------------------

  useEffect(() => {
    if (userId) {
      dispatch(fetchNotes({ userId }));
    } else {
      dispatch(notesReset()); // logged out: clear cached notes
    }
  }, [userId, dispatch]);

  // Coming back to the tab: only refetches if the cache is older than 2 min
  useEffect(() => {
    if (!userId) return;

    function refresh() {
      if (document.visibilityState === "visible") {
        dispatch(fetchNotes({ userId }));
      }
    }

    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [userId, dispatch]);

  // Pinned first, then most recently edited
  const sortedNotes = useMemo(
    () =>
      [...notes].sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          (Date.parse(b.updatedAt || "") || 0) -
            (Date.parse(a.updatedAt || "") || 0),
      ),
    [notes],
  );

  // ----------------------------------------
  // PIN / DELETE (optimistic logic lives in the slice)
  // ----------------------------------------

  async function handleTogglePin(id: string) {
    if (busyId || !userId) return;

    setBusyId(id);
    setActionError("");

    try {
      await dispatch(toggleNotePin({ userId, id })).unwrap();
    } catch (err) {
      setActionError(
        typeof err === "string" ? err : "Couldn't update the note. Try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    if (busyId || !userId) return;

    const note = notes.find((n) => n.id === id);

    if (!note) return;

    const confirmed = window.confirm(
      `Delete "${note.title || "Untitled note"}"? This can't be undone.`,
    );

    if (!confirmed) return;

    setBusyId(id);
    setActionError("");

    try {
      await dispatch(deleteNoteById({ userId, id })).unwrap();
    } catch (err) {
      setActionError(
        typeof err === "string" ? err : "Couldn't delete the note. Try again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  // ----------------------------------------
  // STATES
  // ----------------------------------------

  if (!userId) {
    return (
      <div className="rounded-card border-theme border-border bg-surface px-6 py-12 text-center shadow-card">
        <p className="font-display text-[17px] font-semibold text-ink">
          Sign in to see your notes
        </p>

        <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
          Your notes are saved to your account and load from there.
        </p>

        <Link
          href="/login"
          className="
            group mt-6 inline-flex items-center justify-center gap-2
            rounded-xl border border-border/60
            bg-surface px-7 py-3
            text-[13px] font-semibold tracking-wide text-ink
            shadow-[5px_5px_10px_var(--neu-shadow-dark),-5px_-5px_10px_var(--neu-shadow-light)]
            transition-all duration-300
            hover:-translate-y-0.5
            hover:shadow-[7px_7px_14px_var(--neu-shadow-dark),-7px_-7px_14px_var(--neu-shadow-light)]
            active:translate-y-0
            active:shadow-[inset_4px_4px_8px_var(--neu-shadow-dark),inset_-4px_-4px_8px_var(--neu-shadow-light)]
          "
        >
          <span>Login to Your Account</span>
          <ArrowRight
            size={16}
            className="transition-transform duration-300 group-hover:translate-x-1"
          />
        </Link>
      </div>
    );
  }

  // Skeleton only when there is nothing cached to show yet
  if ((status === "idle" || status === "loading") && notes.length === 0) {
    return (
      <div className="grid gap-3" role="status" aria-label="Loading notes">
        {[0, 1, 2, 3].map((i) => (
          <NoteCardSkeleton key={i} index={i} />
        ))}
      </div>
    );
  }

  if (status === "failed" && notes.length === 0) {
    return (
      <div className="rounded-card border-theme border-border bg-surface px-6 py-10 text-center shadow-card">
        <p className="font-display text-[17px] font-semibold text-ink">
          Couldn't load your notes
        </p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
          {error}
        </p>

        <button
          type="button"
          onClick={() => dispatch(fetchNotes({ userId, force: true }))}
          className="tap-scale mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-canvas"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {/* Background refresh failed but cached notes are still shown */}
      {status === "failed" && notes.length > 0 && (
        <p
          role="alert"
          className="flex items-center justify-between gap-3 rounded-card bg-red-50 px-4 py-2.5 text-[13px] text-red-600"
        >
          <span>Couldn't refresh. Showing saved notes.</span>
          <button
            type="button"
            onClick={() => dispatch(fetchNotes({ userId, force: true }))}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </p>
      )}

      {/* Action error */}
      {actionError && (
        <p
          role="alert"
          className="rounded-card bg-red-50 px-4 py-2.5 text-[13px] text-red-600"
        >
          {actionError}
        </p>
      )}

      {/* Empty */}
      {sortedNotes.length === 0 && (
        <div className="rounded-card border-theme border-border bg-surface px-6 py-12 text-center shadow-card">
          <p className="font-display text-[17px] font-semibold text-ink">
            No notes yet
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
            Notes you write will show up here.
          </p>
        </div>
      )}

      {/* Notes */}
      {sortedNotes.map((note, index) => (
        <NoteCard
          key={note.id}
          note={note}
          index={index}
          disabled={busyId === note.id}
          onTogglePin={handleTogglePin}
          onDelete={handleDelete}
        />
      ))}
    </div>
  );
}