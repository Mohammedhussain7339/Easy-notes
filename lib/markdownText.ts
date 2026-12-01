// Helpers that work on the raw markdown stored in a note:
// plain-text previews (secrets masked) and search terms.

import { COLOR_TAGS_GLOBAL } from "./markdownColorSyntax";

// "Password: abc" style lines become credential cards in the editor.
// Shared by the editor and by the plain-text preview below.
export const CREDENTIAL_PATTERN =
  /^\s*(user\s*id|username|user\s*name|login|email|password|passcode|api\s*key|access\s*key|secret|token|access\s*token|refresh\s*token|client\s*id|client\s*secret|account\s*id|pin)\s*[:=]\s*(.+?)\s*$/i;

const MASK = "\u2022\u2022\u2022\u2022\u2022\u2022";

// ============================================
// MARKDOWN -> PLAIN TEXT
// ============================================

function stripInline(line: string): string {
  return line
    .replace(COLOR_TAGS_GLOBAL, "") // {c=#hex}...{/c}, {h=#hex}...{/h}
    .replace(/~~([^~]+)~~/g, "$1") // strikethrough
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links
    .replace(/==([^=]+)==/g, "$1") // highlight
    .replace(/\*\*([^*]+)\*\*/g, "$1") // bold
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, "$1"); // italic
}

function stripBlockPrefix(line: string): string {
  return line
    .replace(/^\s*#{1,6}\s+/, "") // headings
    .replace(/^\s*>\s?/, "") // quotes
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+/, "") // task items
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ""); // bullets / numbers
}

const plainCache = new Map<string, string>();

// Plain text of a note, one line per space. Credential values are masked so a
// password never shows up in a card preview or a search snippet.
export function plainText(markdown: string): string {
  const cached = plainCache.get(markdown);
  if (cached !== undefined) return cached;

  const parts: string[] = [];

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = stripInline(stripBlockPrefix(rawLine)).trim();

    if (!line) continue;

    const credential = line.match(CREDENTIAL_PATTERN);

    parts.push(credential ? `${credential[1]}: ${MASK}` : line);
  }

  const result = parts.join(" ");

  if (plainCache.size > 300) plainCache.clear();
  plainCache.set(markdown, result);

  return result;
}

// ============================================
// SEARCH TERMS + PREVIEW
// ============================================

// "Milk  eggs" -> ["milk", "eggs"]
export function queryTerms(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    ),
  );
}

// Short preview. While searching, the window moves to the first match so the
// reason a note was found is visible.
export function previewText(
  markdown: string,
  maxLength: number,
  terms: string[] = [],
): string {
  const text = plainText(markdown);

  if (text.length <= maxLength) return text;

  const lower = text.toLowerCase();

  let matchAt = -1;
  let matchLen = 0;

  for (const term of terms) {
    const at = lower.indexOf(term);

    if (at !== -1 && (matchAt === -1 || at < matchAt)) {
      matchAt = at;
      matchLen = term.length;
    }
  }

  // No match, or the match is already inside the normal preview
  if (matchAt === -1 || matchAt + matchLen <= maxLength) {
    return `${text.slice(0, maxLength).trimEnd()}\u2026`;
  }

  let start = Math.max(0, matchAt - 24);
  const space = text.lastIndexOf(" ", start);

  if (space > start - 16) start = space + 1; // don't cut a word in half

  const end = start + maxLength;
  const slice = text.slice(start, end).trim();

  return `\u2026${slice}${end < text.length ? "\u2026" : ""}`;
}