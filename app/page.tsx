"use client";

import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { UserRound } from "lucide-react";

import { RootState } from "@/app/store/store";
import { clearUser } from "@/app/store/userSlice";
import { notesReset } from "@/app/store/notesSlice";
import { CATEGORIES } from "@/lib/types";
import { useNoteView } from "@/lib/useNoteView";
import { useNoteSort } from "@/lib/useNoteSort";
import { flushPendingDeletes } from "@/lib/undoDelete";
import {
  countByCategory,
  searchNotes,
  type CategoryOrAll,
} from "@/lib/notesFilter";

import SearchBar from "@/components/SearchBar";
import CategoryFilter from "@/components/CategoryFilter";
import FAB from "@/components/FAB";
import ViewToggle from "@/components/ViewToggle";
import SortMenu from "@/components/SortMenu";
import SettingsLink from "@/components/SettingsLink";
import { NotesList } from "@/components/NotesList";

export default function HomePage() {
  // Authenticated user + cached notes come from Redux (NotesList fetches them).
  const user = useSelector((state: RootState) => state.user);
  const notes = useSelector((state: RootState) => state.notes.items);

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryOrAll>("All");
  const [view, setView] = useNoteView();
  const [sort, setSort] = useNoteSort();

  const dispatch = useDispatch();

  const handleLogout = () => {
    toast("Confirm Logout", {
      description: "Are you sure you want to log out of your account?",
      action: {
        label: "Yes, Logout",
        onClick: async () => {
          try {
            // 0. Finish deletes that are still waiting for their Undo window
            await flushPendingDeletes();

            // 1. End the session first, without auto-redirect
            await signOut({ redirect: false, callbackUrl: "/login" });

            // 2. Then clear client state (user + cached notes)
            dispatch(clearUser());
            dispatch(notesReset());

            // 3. Hard navigation so all cached state is dropped
            window.location.href = "/login";
          } catch (error) {
            console.error("Logout error:", error);
            toast.error("Unable to log out. Please try again.");
          }
        },
      },
      cancel: { label: "Cancel", onClick: () => {} },
      duration: 6000,
    });
  };
  // Search drives the chip counts; NotesList applies search + category itself.
  const searched = useMemo(() => searchNotes(notes, query), [notes, query]);

  const counts = useMemo(
    () => countByCategory(searched, CATEGORIES),
    [searched],
  );

  const hasAnyNotes = notes.length > 0;

  return (
    <div className="flex min-h-dvh flex-col pb-28">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b-theme border-border bg-canvas px-5 pb-4 pt-6 backdrop-blur-theme">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="font-display text-[26px] font-semibold leading-none text-ink">
              Marginalia
            </h1>

            <p className="mt-1.5 font-mono text-[11px] uppercase tracking-wide text-ink-faint">
              {hasAnyNotes
                ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}`
                : "A quiet place to keep notes"}
            </p>
          </div>

          <SettingsLink />
        </div>

        {/* Redux User Information */}
        {user?.userId && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-accent-soft/40 p-3.5 transition-colors">
            {/* Profile Avatar */}
            <div className="relative shrink-0">
              {user.image ? (
                <img
                  src={user.image}
                  alt={user.name || "User"}
                  className="h-12 w-12 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-canvas text-ink-soft">
                  <UserRound className="h-6 w-6" strokeWidth={1.7} />
                </div>
              )}

              {/* Online Indicator */}
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-canvas bg-green-500" />
            </div>
            {/* User Details */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {user.name || "Welcome"}
              </p>

              <p className="mt-0.5 truncate text-xs text-ink-soft">
                Personal workspace
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-red-500/20 bg-canvas px-3 py-1.5 transition-all duration-300 hover:border-red-500/40 hover:bg-red-500/10 active:scale-95">
              <span className="relative flex h-2 w-2">
                <span className="absolute h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                <span className="relative h-2 w-2 rounded-full bg-red-500" />
              </span>

              <span className="text-[11px] font-semibold text-red-500">
                Logout
              </span>
            </button>{" "}
          </div>
        )}

        <SearchBar value={query} onChange={setQuery} />

        {hasAnyNotes && (
          <div className="mt-3">
            <CategoryFilter
              categories={CATEGORIES}
              active={activeCategory}
              onChange={setActiveCategory}
              counts={counts}
            />
          </div>
        )}
      </header>

      <main className="flex-1 px-5 pt-4">
        {hasAnyNotes && (
          <div className="mb-3 flex items-center justify-end gap-2">
            <SortMenu value={sort} onChange={setSort} />
            <ViewToggle value={view} onChange={setView} />
          </div>
        )}

        <NotesList
          query={query}
          category={activeCategory}
          view={view}
          sort={sort}
        />
      </main>

      {user?.userId && <FAB />}
    </div>
  );
}