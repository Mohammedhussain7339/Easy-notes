// Grouping helpers for the "Timeline" and "By category" views.
// Input is expected to be already filtered + sorted (pinned first, then
// updatedAt desc); the order inside every group is kept as it comes in.

import type { Category, Note } from "./types";

export interface NoteGroup {
  key: string;
  label: string;
  notes: Note[];
  category?: Category;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

const DAY = 86_400_000;

interface DateGroupOptions {
  now?: Date;
  // Which date decides the bucket (follows the "Date created" sort)
  field?: "updatedAt" | "createdAt";
  // false: pinned notes stay in their date bucket instead of a "Pinned" section
  pinnedFirst?: boolean;
}

export function groupByDate(
  notes: Note[],
  { now = new Date(), field = "updatedAt", pinnedFirst = true }: DateGroupOptions = {},
): NoteGroup[] {
  const today = startOfDay(now);

  const buckets: NoteGroup[] = [
    { key: "pinned", label: "Pinned", notes: [] },
    { key: "today", label: "Today", notes: [] },
    { key: "yesterday", label: "Yesterday", notes: [] },
    { key: "week", label: "Previous 7 days", notes: [] },
    { key: "month", label: "Previous 30 days", notes: [] },
    { key: "earlier", label: "Earlier", notes: [] },
  ];

  const [pinned, todayB, yesterday, week, month, earlier] = buckets;

  for (const note of notes) {
    if (pinnedFirst && note.pinned) {
      pinned.notes.push(note);
      continue;
    }

    const t = Date.parse(note[field] || "");
    const diffDays = Number.isNaN(t)
      ? Infinity
      : Math.floor((today - startOfDay(new Date(t))) / DAY);

    if (diffDays <= 0) todayB.notes.push(note);
    else if (diffDays === 1) yesterday.notes.push(note);
    else if (diffDays < 7) week.notes.push(note);
    else if (diffDays < 30) month.notes.push(note);
    else earlier.notes.push(note);
  }

  return buckets.filter((b) => b.notes.length > 0);
}

export function groupByCategory(
  notes: Note[],
  categories: Category[],
): NoteGroup[] {
  return categories
    .map((category) => ({
      key: category,
      label: category,
      category,
      notes: notes.filter((n) => n.category === category),
    }))
    .filter((g) => g.notes.length > 0);
}