// Save as: lib/notesApi.ts
// Single place for the Notes API + shared types (used by the slice, list and editor).

export type Category =
  | "Personal"
  | "Work"
  | "Ideas"
  | "Journal"
  | "To-do"
  | "Other";

export interface Attachment {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  key: string;
  uploadedAt?: string;
}

export interface Note {
  id: string;
  userId?: string;
  title: string;
  content: string;
  category: Category;
  pinned: boolean;
  attachments?: Attachment[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteDraft {
  title: string;
  content: string;
  category: Category;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  note?: T;
  notes?: Note[];
  uploadUrl?: string;
  fields?: Record<string, string>;
  key?: string;
  downloadUrl?: string;
  attachment?: Attachment;
  attachments?: Attachment[];
}

export const NOTES_API =
  process.env.NEXT_PUBLIC_NOTES_API ??
  "https://e0c8z9dp7l.execute-api.ap-south-1.amazonaws.com/dev";

// ============================================
// BASE REQUEST (all operations use POST)
// ============================================

export async function notesRequest<T = unknown>(
  data: Record<string, unknown>,
): Promise<ApiResponse<T>> {
  const response = await fetch(NOTES_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
    // Lets a save finish even if the tab is closing
    keepalive: true,
  });

  const responseText = await response.text();

  let result: any;

  try {
    result = JSON.parse(responseText);

    // Handle nested Lambda / API Gateway response
    if (result?.body !== undefined) {
      result =
        typeof result.body === "string"
          ? JSON.parse(result.body)
          : result.body;
    }
  } catch {
    console.error("Invalid API response:", responseText);
    throw new Error("Invalid server response.");
  }

  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Notes request failed.");
  }

  return result as ApiResponse<T>;
}

// ============================================
// NORMALISE (backend field names can differ)
// ============================================

export function normalizeNote(raw: any): Note {
  const createdAt = raw?.createdAt ?? raw?.created_at ?? "";

  return {
    ...raw,
    id: String(raw?.id ?? raw?.noteId ?? raw?.note_id ?? ""),
    title: raw?.title ?? "",
    content: raw?.content ?? "",
    category: raw?.category ?? "Other",
    pinned: Boolean(raw?.pinned),
    attachments: Array.isArray(raw?.attachments) ? raw.attachments : [],
    createdAt,
    updatedAt: raw?.updatedAt ?? raw?.updated_at ?? createdAt,
  } as Note;
}

// ============================================
// NOTE OPERATIONS
// ============================================

export async function getNotes(userId: string): Promise<Note[]> {
  const result: any = await notesRequest({ action: "get", userId });

  const list = result.notes ?? result.data ?? result.items ?? [];

  return (Array.isArray(list) ? list : [])
    .map(normalizeNote)
    .filter((note) => note.id);
}

export async function createNote(
  userId: string,
  draft: NoteDraft,
): Promise<Note> {
  const result = await notesRequest<Note>({
    action: "create",
    userId,
    ...draft,
    pinned: false,
  });

  if (!result.note?.id) {
    throw new Error("Note ID was not returned by the server.");
  }

  return normalizeNote(result.note);
}

export async function updateNote(
  userId: string,
  id: string,
  draft: NoteDraft,
  pinned: boolean,
): Promise<void> {
  await notesRequest({ action: "update", userId, id, ...draft, pinned });
}

export async function setNotePinned(
  userId: string,
  note: Note,
  pinned: boolean,
): Promise<void> {
  await updateNote(
    userId,
    note.id,
    { title: note.title, content: note.content, category: note.category },
    pinned,
  );
}

export async function removeNote(userId: string, id: string): Promise<void> {
  await notesRequest({ action: "delete", userId, id });
}