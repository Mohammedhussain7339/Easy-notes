"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  Paperclip,
  Pin,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { RootState } from "@/app/store/store";
import type { Note } from "@/lib/notesApi";
import HighlightText from "@/components/HighlightText";
import {
  DEFAULT_SORT,
  filterAndSortNotes,
  type CategoryOrAll,
  type SortOptions,
} from "@/lib/notesFilter";
import { previewText, queryTerms } from "@/lib/markdownText";
import { scheduleNoteDelete } from "@/lib/undoDelete";
import { useOnlineStatus } from "@/lib/useOnlineStatus";
import { groupByCategory, groupByDate } from "@/lib/notesGroups";
import { CATEGORIES } from "@/lib/types";
import type { NoteView } from "@/lib/useNoteView";
import { categoryStyle, formatRelativeDate } from "@/lib/utils";
import {
  fetchNotes,
  notesReset,
  toggleNotePin,
  useAppDispatch,
} from "@/app/store/notesSlice";

// ============================================
// NOTE CARD
// ============================================

// How a single card is drawn. "timeline" and "category" are page-level
// groupings that reuse the "list" and "grid" cards.
type CardLayout = "list" | "grid" | "compact" | "masonry";

function cardLayoutFor(view: NoteView): CardLayout {
  if (view === "timeline") return "list";
  if (view === "category") return "grid";
  return view;
}

interface NoteCardProps {
  note: Note;
  onTogglePin: (id: string) => void;
  onDelete?: (id: string) => void;
  disabled?: boolean;
  index: number;
  view?: CardLayout;
  // Lower-case search words: highlighted in the title and the preview
  terms?: string[];
}

const NO_TERMS: string[] = [];

// Pin + delete buttons, shared by every view
function CardActions({
  note,
  onTogglePin,
  onDelete,
  layout,
}: {
  note: Note;
  onTogglePin: (id: string) => void;
  onDelete?: (id: string) => void;
  layout: "col" | "row";
}) {
  const size = layout === "col" ? "h-9 w-9" : "h-8 w-8";

  return (
    <div
      className={`flex shrink-0 items-center gap-0.5 ${
        layout === "col" ? "flex-col" : ""
      }`}
    >
      <button
        type="button"
        aria-label={note.pinned ? "Unpin note" : "Pin note"}
        aria-pressed={note.pinned}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTogglePin(note.id);
        }}
        className={`tap-scale flex ${size} items-center justify-center rounded-full transition-colors duration-150 ${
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
          className={`tap-scale flex ${size} items-center justify-center rounded-full text-ink-faint opacity-0 transition-colors duration-150 hover:bg-red-50 hover:text-red-500 focus-visible:opacity-100 group-hover:opacity-100`}
        >
          <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

export default function NoteCard({
  note,
  onTogglePin,
  onDelete,
  disabled = false,
  index,
  view = "list",
  terms = NO_TERMS,
}: NoteCardProps) {
  const style = categoryStyle(note.category);
  const attachmentCount = note.attachments?.length ?? 0;

  const base = `group relative animate-fade-in overflow-hidden rounded-card border-theme border-border bg-surface shadow-card backdrop-blur-theme transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover active:translate-y-0 active:scale-[0.99] ${
    disabled ? "pointer-events-none opacity-60" : ""
  }`;

  const animationStyle = { animationDelay: `${Math.min(index, 8) * 35}ms` };

  const spine = (
    <span
      aria-hidden
      className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-full ${style.tab}`}
    />
  );

  const attachmentBadge = attachmentCount > 0 && (
    <span className="flex items-center gap-1">
      <Paperclip className="h-3 w-3" strokeWidth={2} />
      {attachmentCount}
    </span>
  );

  // ---------------- COMPACT: one line per note ----------------
  if (view === "compact") {
    return (
      <Link
        href={`/note/${note.id}`}
        style={animationStyle}
        className={`${base} flex items-center gap-3 py-1.5 pl-5 pr-2`}
      >
        <span
          aria-hidden
          className={`absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full ${style.tab}`}
        />

        <h3 className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-ink">
          <HighlightText text={note.title || "Untitled note"} terms={terms} />
        </h3>

        <span className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">
          {attachmentBadge}
          {formatRelativeDate(note.updatedAt)}
        </span>

        <CardActions
          note={note}
          onTogglePin={onTogglePin}
          onDelete={onDelete}
          layout="row"
        />
      </Link>
    );
  }

  // ---------------- GRID / MASONRY: tile with longer preview ----------------
  if (view === "grid" || view === "masonry") {
    const masonry = view === "masonry";

    return (
      <Link
        href={`/note/${note.id}`}
        style={animationStyle}
        className={`${base} flex flex-col ${masonry ? "" : "h-full"}`}
      >
        {spine}

        <div className="flex flex-1 flex-col py-3.5 pl-5 pr-3">
          <span
            className={`mb-1 text-[10.5px] font-mono font-medium uppercase tracking-wider ${style.text}`}
          >
            {note.category}
          </span>

          <h3 className="line-clamp-2 font-display text-[16px] font-semibold leading-snug text-ink">
            <HighlightText text={note.title || "Untitled note"} terms={terms} />
          </h3>

          <p
            className={`mt-1 text-[13px] leading-relaxed text-ink-soft ${
              masonry ? "line-clamp-6" : "line-clamp-4"
            }`}
          >
            <HighlightText
              text={
                previewText(note.content, masonry ? 260 : 160, terms) ||
                "No additional text"
              }
              terms={terms}
            />
          </p>

          <div className="mt-auto flex items-end justify-between gap-1 pt-3">
            <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-wide text-ink-faint">
              {formatRelativeDate(note.updatedAt)}
              {attachmentBadge}
            </p>

            <CardActions
              note={note}
              onTogglePin={onTogglePin}
              onDelete={onDelete}
              layout="row"
            />
          </div>
        </div>
      </Link>
    );
  }

  // ---------------- LIST (default) ----------------
  return (
    <Link
      href={`/note/${note.id}`}
      style={animationStyle}
      className={`${base} block`}
    >
      {spine}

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
            <HighlightText text={note.title || "Untitled note"} terms={terms} />
          </h3>
          <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-ink-soft">
            <HighlightText
              text={
                previewText(note.content, 108, terms) || "No additional text"
              }
              terms={terms}
            />
          </p>
          <p className="mt-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-ink-faint">
            {formatRelativeDate(note.updatedAt)}
            {attachmentBadge}
          </p>
        </div>

        <CardActions
          note={note}
          onTogglePin={onTogglePin}
          onDelete={onDelete}
          layout="col"
        />
      </div>
    </Link>
  );
}

// ============================================
// LOADING SKELETON (matches card shape)
// ============================================

function NoteCardSkeleton({
  index,
  compact = false,
}: {
  index: number;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div
        aria-hidden
        style={{ animationDelay: `${index * 60}ms` }}
        className="relative flex animate-pulse items-center gap-3 overflow-hidden rounded-card border-theme border-border bg-surface py-3.5 pl-5 pr-4 shadow-card"
      >
        <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-accent-soft" />
        <div className="h-3.5 w-1/2 rounded-full bg-accent-soft" />
        <div className="ml-auto h-2.5 w-14 rounded-full bg-accent-soft" />
      </div>
    );
  }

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

const TILE_GRID = "grid grid-cols-2 gap-3 lg:grid-cols-3";

// Container classes for flat views (and for the skeleton of every view)
function layoutClass(view: NoteView): string {
  if (view === "grid" || view === "masonry" || view === "category") {
    return TILE_GRID;
  }
  if (view === "compact") return "grid gap-2";
  return "grid gap-3"; // list, timeline
}

function ListSkeleton({ view }: { view: NoteView }) {
  const count = view === "list" ? 4 : 6;

  return (
    <div
      className={layoutClass(view)}
      role="status"
      aria-label="Loading notes"
    >
      {Array.from({ length: count }, (_, i) => (
        <NoteCardSkeleton key={i} index={i} compact={view === "compact"} />
      ))}
    </div>
  );
}

// ============================================
// NOTES LIST - reads from the Redux cache
// ============================================

interface NotesListProps {
  // Client-side only: filtering never triggers an API call
  query?: string;
  category?: CategoryOrAll;
  // Layout of the cards: list (default), grid or compact
  view?: NoteView;
  sort?: SortOptions;
}

export function NotesList({
  query = "",
  category = "All",
  view = "list",
  sort = DEFAULT_SORT,
}: NotesListProps) {
  const dispatch = useAppDispatch();

  const { data: session, status: sessionStatus } = useSession();
  const online = useOnlineStatus();

  const user = useSelector((state: RootState) => state.user);
  const userId = user?.userId ? String(user.userId) : "";

  // Session still loading, or session is ready but SyncUser has not copied
  // the user into Redux yet: show the skeleton, not "Sign in".
  const resolvingUser =
    sessionStatus === "loading" || (Boolean(session?.user?.id) && !userId);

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
    } else if (sessionStatus === "unauthenticated") {
      dispatch(notesReset()); // logged out: clear cached notes
    }
  }, [userId, sessionStatus, dispatch]);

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

  // Search + category filter, then the chosen sort order
  const visibleNotes = useMemo(
    () => filterAndSortNotes(notes, query, category, sort),
    [notes, query, category, sort],
  );

  const terms = useMemo(() => queryTerms(query), [query]);

  const isFiltering = query.trim() !== "" || category !== "All";

  // Only the grouped views need sections
  const groups = useMemo(() => {
    if (view === "timeline") {
      return groupByDate(visibleNotes, {
        field: sort.sort === "created" ? "createdAt" : "updatedAt",
        pinnedFirst: sort.pinnedFirst,
      });
    }
    if (view === "category") return groupByCategory(visibleNotes, CATEGORIES);
    return [];
  }, [view, visibleNotes, sort]);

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

  // No confirm dialog: the note is hidden at once and an "Undo" toast stays
  // for 5 seconds. The API call happens after that (lib/undoDelete.ts).
  function handleDelete(id: string) {
    if (!userId) return;

    const note = notes.find((n) => n.id === id);

    if (note) scheduleNoteDelete(userId, note);
  }

  // ----------------------------------------
  // STATES
  // ----------------------------------------

  if (!userId) {
    if (resolvingUser) return <ListSkeleton view={view} />;

    // The session check needs the network: don't claim the user is signed out
    if (!online) {
      return (
        <div className="rounded-card border-theme border-border bg-surface px-6 py-12 text-center shadow-card">
          <p className="font-display text-[17px] font-semibold text-ink">
            You're offline
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
            Connect to the internet to load your notes.
          </p>
        </div>
      );
    }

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
    return <ListSkeleton view={view} />;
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

  const cardLayout = cardLayoutFor(view);

  function renderCard(note: Note, index: number) {
    return (
      <NoteCard
        key={note.id}
        note={note}
        index={index}
        view={cardLayout}
        terms={terms}
        disabled={busyId === note.id}
        onTogglePin={handleTogglePin}
        onDelete={handleDelete}
      />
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
      {visibleNotes.length === 0 && (
        <div className="rounded-card border-theme border-border bg-surface px-6 py-12 text-center shadow-card">
          <p className="font-display text-[17px] font-semibold text-ink">
            {isFiltering && notes.length > 0
              ? "No matching notes"
              : "No notes yet"}
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
            {isFiltering && notes.length > 0
              ? "Try a different search or category."
              : "Notes you write will show up here."}
          </p>
        </div>
      )}

      {/* Masonry: CSS columns, cards keep their natural height */}
      {visibleNotes.length > 0 && view === "masonry" && (
        <div className="columns-2 gap-3 lg:columns-3">
          {visibleNotes.map((note, index) => (
            <div key={note.id} className="mb-3 break-inside-avoid">
              {renderCard(note, index)}
            </div>
          ))}
        </div>
      )}

      {/* Timeline / By category: sections with a heading */}
      {visibleNotes.length > 0 && (view === "timeline" || view === "category") && (
        <div className="grid gap-6">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h2 className="mb-2.5 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                {group.category && (
                  <span
                    aria-hidden
                    className={`h-1.5 w-1.5 rounded-full ${
                      categoryStyle(group.category).tab
                    }`}
                  />
                )}
                {group.label}
                <span className="tabular-nums opacity-70">
                  {group.notes.length}
                </span>
              </h2>

              <div className={layoutClass(view)}>
                {group.notes.map((note, index) => renderCard(note, index))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Flat views: list / grid / compact */}
      {visibleNotes.length > 0 &&
        (view === "list" || view === "grid" || view === "compact") && (
          <div className={layoutClass(view)}>
            {visibleNotes.map((note, index) => renderCard(note, index))}
          </div>
        )}
    </div>
  );
}