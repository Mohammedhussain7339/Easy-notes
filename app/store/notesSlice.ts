// Save as: app/store/notesSlice.ts
//
// Register it in your store:
//   import notesReducer from "./notesSlice";
//   reducer: { user: userReducer, notes: notesReducer, ... }

import {
  createAsyncThunk,
  createSlice,
  type Action,
  type PayloadAction,
  type ThunkDispatch,
} from "@reduxjs/toolkit";
import { useDispatch } from "react-redux";
import {
  getNotes,
  setNotePinned,
  type Attachment,
  type Note,
} from "@/lib/notesApi";

// Cached notes are treated as fresh for this long. Inside this window,
// opening the list / refocusing the tab makes NO api call.
export const STALE_MS = 2 * 60 * 1000;

// ============================================
// STATE
// ============================================

export interface NotesState {
  items: Note[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string;
  userId: string | null;
  lastFetchedAt: number;
  // Notes hidden while their "Undo" window is open (see lib/undoDelete.ts).
  // A refetch must not bring them back before the delete is committed.
  pendingDeleteIds: string[];
}

type NotesRoot = { notes: NotesState };

const initialState: NotesState = {
  items: [],
  status: "idle",
  error: "",
  userId: null,
  lastFetchedAt: 0,
  pendingDeleteIds: [],
};

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

// ============================================
// THUNKS
// ============================================

// Fetches only when the cache is empty/stale (or force: true)
export const fetchNotes = createAsyncThunk<
  Note[],
  { userId: string; force?: boolean },
  { state: NotesRoot; rejectValue: string }
>(
  "notes/fetch",
  async ({ userId }, { rejectWithValue }) => {
    try {
      return await getNotes(userId);
    } catch (err) {
      return rejectWithValue(errorMessage(err, "Unable to fetch notes."));
    }
  },
  {
    condition: ({ userId, force }, { getState }) => {
      const s = getState().notes;

      if (s.status === "loading") return false; // already in flight
      if (force) return true;

      const fresh =
        s.userId === userId &&
        s.status === "succeeded" &&
        Date.now() - s.lastFetchedAt < STALE_MS;

      return !fresh;
    },
  },
);

// Optimistic pin, rolls back if the API fails
export const toggleNotePin = createAsyncThunk<
  void,
  { userId: string; id: string },
  { state: NotesRoot; rejectValue: string }
>("notes/togglePin", async ({ userId, id }, { getState, dispatch, rejectWithValue }) => {
  const note = getState().notes.items.find((n) => n.id === id);

  if (!note) return;

  dispatch(notePatched({ id, changes: { pinned: !note.pinned } }));

  try {
    await setNotePinned(userId, note, !note.pinned);
  } catch (err) {
    dispatch(notePatched({ id, changes: { pinned: note.pinned } }));
    return rejectWithValue(
      errorMessage(err, "Couldn't update the note. Try again."),
    );
  }
});

// ============================================
// SLICE
// ============================================

const notesSlice = createSlice({
  name: "notes",
  initialState,

  reducers: {
    // Add a note, or replace it if it already exists
    noteUpserted(state, action: PayloadAction<Note>) {
      const index = state.items.findIndex((n) => n.id === action.payload.id);

      if (index === -1) state.items.unshift(action.payload);
      else state.items[index] = action.payload;
    },

    // Change a few fields of an existing note
    notePatched(
      state,
      action: PayloadAction<{ id: string; changes: Partial<Note> }>,
    ) {
      const note = state.items.find((n) => n.id === action.payload.id);

      if (note) Object.assign(note, action.payload.changes);
    },

    noteRemoved(state, action: PayloadAction<string>) {
      state.items = state.items.filter((n) => n.id !== action.payload);
    },

    // Delete started: hide the note, but the API call has not happened yet
    deleteScheduled(state, action: PayloadAction<string>) {
      state.items = state.items.filter((n) => n.id !== action.payload);

      if (!state.pendingDeleteIds.includes(action.payload)) {
        state.pendingDeleteIds.push(action.payload);
      }
    },

    // Undo (or a failed delete): the note comes back
    deleteUndone(state, action: PayloadAction<Note>) {
      state.pendingDeleteIds = state.pendingDeleteIds.filter(
        (id) => id !== action.payload.id,
      );

      if (!state.items.some((n) => n.id === action.payload.id)) {
        state.items.unshift(action.payload);
      }
    },

    // The API confirmed the delete
    deleteSettled(state, action: PayloadAction<string>) {
      state.pendingDeleteIds = state.pendingDeleteIds.filter(
        (id) => id !== action.payload,
      );
    },

    attachmentAdded(
      state,
      action: PayloadAction<{ noteId: string; attachment: Attachment }>,
    ) {
      const note = state.items.find((n) => n.id === action.payload.noteId);

      if (note) {
        note.attachments = [
          ...(note.attachments ?? []),
          action.payload.attachment,
        ];
      }
    },

    attachmentRemoved(
      state,
      action: PayloadAction<{ noteId: string; attachmentId: string }>,
    ) {
      const note = state.items.find((n) => n.id === action.payload.noteId);

      if (note) {
        note.attachments = (note.attachments ?? []).filter(
          (a) => a.id !== action.payload.attachmentId,
        );
      }
    },

    // Call on logout
    notesReset() {
      return initialState;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchNotes.pending, (state, action) => {
        // A different user logged in: never show the previous user's notes
        if (state.userId !== action.meta.arg.userId) {
          state.items = [];
          state.userId = action.meta.arg.userId;
          state.lastFetchedAt = 0;
        }

        state.status = "loading";
        state.error = "";
      })
      .addCase(fetchNotes.fulfilled, (state, action) => {
        state.items = action.payload.filter(
          (n) => !state.pendingDeleteIds.includes(n.id),
        );
        state.status = "succeeded";
        state.lastFetchedAt = Date.now();
      })
      .addCase(fetchNotes.rejected, (state, action) => {
        state.status = "failed";
        state.error =
          action.payload ?? action.error.message ?? "Unable to fetch notes.";
      });
  },
});

export const {
  noteUpserted,
  notePatched,
  noteRemoved,
  deleteScheduled,
  deleteUndone,
  deleteSettled,
  attachmentAdded,
  attachmentRemoved,
  notesReset,
} = notesSlice.actions;

export default notesSlice.reducer;

// ============================================
// SELECTORS + TYPED DISPATCH
// ============================================

export const selectNoteById = (id: string) => (state: NotesRoot) =>
  state.notes.items.find((n) => n.id === id);

export type NotesThunkDispatch = ThunkDispatch<NotesRoot, undefined, Action>;

export const useAppDispatch = () => useDispatch<NotesThunkDispatch>();