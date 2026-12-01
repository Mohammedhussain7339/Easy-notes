// How colours are stored inside the note's markdown (so they reach the database):
//
//   {c=#dc2626}red text{/c}        text colour
//   {h=#fde047}marked text{/h}     marker (highlight) colour
//   ~~done~~                       strikethrough (standard markdown)
//   ==marked==                     default highlight (older notes)
//
// The colour is always #hex, nothing else is accepted, so a note can never
// inject attributes or HTML through this syntax.

export const COLOR_OPEN = /^\{([ch])=(#[0-9a-fA-F]{3,8})\}/;
export const COLOR_CLOSE = /^\{\/([ch])\}/;

// All colour tags, for stripping them from plain-text previews
export const COLOR_TAGS_GLOBAL = /\{[ch]=#[0-9a-fA-F]{3,8}\}|\{\/[ch]\}/g;

const MARKER_TEXT_COLOR = "#1c1917";

// Teaches markdown-it the syntax above. Safe to call many times (tiptap-markdown
// runs "setup" on every parse), it only registers once per markdown-it instance.
export function registerColorSyntax(md: any): void {
  if (md.__marginaliaColors) return;

  md.__marginaliaColors = true;

  md.inline.ruler.before(
    "emphasis",
    "marginalia_color",
    (state: any, silent: boolean) => {
      // 0x7B = "{"
      if (state.src.charCodeAt(state.pos) !== 0x7b) return false;

      const rest = state.src.slice(state.pos, state.pos + 16);

      // Plain html_inline tokens (nesting 0) on purpose: a stray "{/c}" or an
      // unclosed "{c=...}" must never upset markdown-it's delimiter stack,
      // otherwise the whole note would fail to load. The HTML below is built
      // only from a validated #hex colour, never from free text.
      const open = COLOR_OPEN.exec(rest);

      if (open) {
        if (!silent) {
          const color = open[2];

          const token = state.push("html_inline", "", 0);

          token.content =
            open[1] === "c"
              ? `<span data-text-color="${color}" style="color: ${color}">`
              : `<mark data-color="${color}" style="background-color: ${color}; color: ${MARKER_TEXT_COLOR}">`;
        }

        state.pos += open[0].length;
        return true;
      }

      const close = COLOR_CLOSE.exec(rest);

      if (close) {
        if (!silent) {
          const token = state.push("html_inline", "", 0);

          token.content = close[1] === "c" ? "</span>" : "</mark>";
        }

        state.pos += close[0].length;
        return true;
      }

      return false;
    },
  );
}