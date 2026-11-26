// Client-side search / category filter / sort for the notes list.
// Pure functions: no API calls, they only work on the Redux cache.

import type { Category, Note } from "./types";

export type CategoryOrAll = Category | "All";

export function searchNotes(notes: Note[], query: string): Note[] {
  const q = query.trim().toLowerCase();

  if (!q) return notes;

  return notes.filter(
    (n) =>
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
  );
}

// Pinned first, then most recently edited
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      (Date.parse(b.updatedAt || "") || 0) -
        (Date.parse(a.updatedAt || "") || 0),
  );
}

export function filterAndSortNotes(
  notes: Note[],
  query: string,
  category: CategoryOrAll,
): Note[] {
  const searched = searchNotes(notes, query);

  const filtered =
    category === "All"
      ? searched
      : searched.filter((n) => n.category === category);

  return sortNotes(filtered);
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
