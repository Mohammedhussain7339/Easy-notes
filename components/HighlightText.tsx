import type { ReactNode } from "react";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Wraps every search term found in `text` in a <mark>
export default function HighlightText({
  text,
  terms,
}: {
  text: string;
  terms: string[];
}): ReactNode {
  if (!text || terms.length === 0) return text;

  // Longest first, so "note" wins over "no" when both are searched
  const pattern = new RegExp(
    `(${[...terms]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|")})`,
    "gi",
  );

  // split() with one capture group: matches sit at the odd indexes
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="rounded-sm bg-yellow-200 px-0.5 text-yellow-950 dark:bg-yellow-500/30 dark:text-yellow-100"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}