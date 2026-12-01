// Colour palettes for the editor toolbar + helpers to read colours safely.

export interface ColorOption {
  name: string;
  value: string; // always #rrggbb
}

// Text colours: mid tones that stay readable on light and dark themes
export const TEXT_COLORS: ColorOption[] = [
  { name: "Red", value: "#dc2626" },
  { name: "Orange", value: "#ea580c" },
  { name: "Green", value: "#16a34a" },
  { name: "Teal", value: "#0d9488" },
  { name: "Blue", value: "#2563eb" },
  { name: "Purple", value: "#9333ea" },
  { name: "Pink", value: "#db2777" },
  { name: "Gray", value: "#6b7280" },
];

// Marker colours: pastel backgrounds (the text on them is always dark)
export const MARKER_COLORS: ColorOption[] = [
  { name: "Yellow", value: "#fde047" },
  { name: "Orange", value: "#fdba74" },
  { name: "Green", value: "#86efac" },
  { name: "Blue", value: "#93c5fd" },
  { name: "Purple", value: "#d8b4fe" },
  { name: "Pink", value: "#f9a8d4" },
  { name: "Red", value: "#fca5a5" },
  { name: "Gray", value: "#d1d5db" },
];

// Dark text used on top of every marker colour
export const MARKER_TEXT_COLOR = "#1c1917";

const HEX = /^#[0-9a-f]{3,8}$/i;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

// "#DC2626" / "rgb(220, 38, 38)" -> "#dc2626"; anything else -> null
export function normalizeColor(value: string | null | undefined): string | null {
  if (!value) return null;

  const v = value.trim();

  if (HEX.test(v)) return v.toLowerCase();

  const rgb = v.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i,
  );

  if (!rgb) return null;

  const hex = [rgb[1], rgb[2], rgb[3]]
    .map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0"))
    .join("");

  return `#${hex}`;
}

// Only accept colours that are in the palette (used for pasted foreign HTML)
export function paletteColor(
  value: string | null | undefined,
  palette: ColorOption[],
): string | null {
  const color = normalizeColor(value);

  return color && palette.some((p) => p.value === color) ? color : null;
}