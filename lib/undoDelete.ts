// "Delete, then Undo" for the notes list.
//
// Deleting hides the note at once and shows an "Undo" toast. The real API call
// only happens when the undo window ends (or the page is closing / the user logs
// out), so an accidental tap costs nothing.
//
// This is a plain module (not a hook) on purpose: the timer must keep running
// even if the list unmounts, e.g. when the user opens another note.

import { toast } from "sonner";
import { store } from "@/app/store/store";
import {
  deleteScheduled,
  deleteSettled,
  deleteUndone,
} from "@/app/store/notesSlice";
import { removeNote, type Note } from "@/lib/notesApi";

export const UNDO_DELAY_MS = 5000;

interface PendingDelete {
  note: Note;
  userId: string;
  timer: ReturnType<typeof setTimeout>;
}

const pending = new Map<string, PendingDelete>();

const toastId = (noteId: string) => `undo-delete-${noteId}`;

function label(note: Note): string {
  const title = (note.title || "Untitled note").trim();

  return title.length > 28 ? `${title.slice(0, 28).trimEnd()}\u2026` : title;
}

export function scheduleNoteDelete(userId: string, note: Note) {
  if (pending.has(note.id)) return;

  store.dispatch(deleteScheduled(note.id));

  const timer = setTimeout(() => {
    void commit(note.id);
  }, UNDO_DELAY_MS);

  pending.set(note.id, { note, userId, timer });

  toast(`Deleted \u201C${label(note)}\u201D`, {
    id: toastId(note.id),
    duration: UNDO_DELAY_MS,
    action: {
      label: "Undo",
      onClick: () => undo(note.id),
    },
  });
}

function undo(noteId: string) {
  const entry = pending.get(noteId);

  if (!entry) return; // already committed

  clearTimeout(entry.timer);
  pending.delete(noteId);

  store.dispatch(deleteUndone(entry.note));
  toast.dismiss(toastId(noteId));
}

async function commit(noteId: string) {
  const entry = pending.get(noteId);

  if (!entry) return;

  clearTimeout(entry.timer);
  pending.delete(noteId);
  toast.dismiss(toastId(noteId)); // too late to undo

  try {
    await removeNote(entry.userId, noteId);
    store.dispatch(deleteSettled(noteId));
  } catch {
    // Only put the note back if the same user is still looking at the list
    if (store.getState().notes.userId === entry.userId) {
      store.dispatch(deleteUndone(entry.note));
      toast.error(`Couldn't delete \u201C${label(entry.note)}\u201D. It was restored.`);
    } else {
      store.dispatch(deleteSettled(noteId));
    }
  }
}

// Commit every pending delete right now (logout, closing the tab)
export async function flushPendingDeletes(): Promise<void> {
  await Promise.all(Array.from(pending.keys()).map((id) => commit(id)));
}

if (typeof window !== "undefined") {
  // keepalive requests (see notesRequest) survive the page closing
  window.addEventListener("pagehide", () => {
    void flushPendingDeletes();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flushPendingDeletes();
  });
}