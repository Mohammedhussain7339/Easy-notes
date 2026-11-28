// Single source of truth for note types.
// lib/notesApi.ts re-exports these, so either import path works.

export type Category =
  | "Personal"
  | "Work"
  | "Ideas"
  | "Journal"
  | "To-do"
  | "Other";

export const CATEGORIES: Category[] = [
  "Personal",
  "Work",
  "Ideas",
  "Journal",
  "To-do",
  "Other",
];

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