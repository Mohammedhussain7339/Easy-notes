// Client-side search / category filter / sort for the notes list.
// Pure functions: no API calls, they only work on the Redux cache.

import { plainText, queryTerms } from "./markdownText";
import type { Category, Note } from "./types";

export type CategoryOrAll = Category | "All";

// ============================================
// SORT
// ============================================

export type SortKey = "updated" | "created" | "title";

export interface SortOptions {
  sort: SortKey;
  pinnedFirst: boolean;
}

export const DEFAULT_SORT: SortOptions = { sort: "updated", pinnedFirst: true };

function time(iso: string | undefined): number {
  return Date.parse(iso || "") || 0;
}

export function sortNotes(
  notes: Note[],
  { sort, pinnedFirst }: SortOptions = DEFAULT_SORT,
): Note[] {
  return [...notes].sort((a, b) => {
    if (pinnedFirst) {
      const pinned = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinned) return pinned;
    }

    if (sort === "title") {
      const at = a.title.trim();
      const bt = b.title.trim();

      // Untitled notes go last
      if (!at !== !bt) return at ? -1 : 1;

      const byTitle = at.localeCompare(bt, undefined, {
        sensitivity: "base",
        numeric: true,
      });

      return byTitle || time(b.updatedAt) - time(a.updatedAt);
    }

    const field = sort === "created" ? "createdAt" : "updatedAt";

    return time(b[field]) - time(a[field]);
  });
}

// ============================================
// SEARCH (all words must match the title or the text)
// ============================================

export function searchNotes(notes: Note[], query: string): Note[] {
  const terms = queryTerms(query);

  if (terms.length === 0) return notes;

  return notes.filter((n) => {
    // plainText() masks credential values, so passwords can't be searched
    const haystack = `${n.title}\n${plainText(n.content)}`.toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

export function filterAndSortNotes(
  notes: Note[],
  query: string,
  category: CategoryOrAll,
  sort: SortOptions = DEFAULT_SORT,
): Note[] {
  const searched = searchNotes(notes, query);

  const filtered =
    category === "All"
      ? searched
      : searched.filter((n) => n.category === category);

  return sortNotes(filtered, sort);
}

// Chip counts: based on the search result, so they follow the query
export function countByCategory(
  searched: Note[],
  categories: Category[],
): Partial<Record<CategoryOrAll, number>> {
  const map: Partial<Record<CategoryOrAll, number>> = {
    All: searched.length,
  };

  for (const cat of categories) {
    map[cat] = searched.filter((n) => n.category === cat).length;
  }

  return map;
}