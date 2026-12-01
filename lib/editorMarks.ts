// Tiptap marks for coloured text and coloured markers.
// Both are saved into the note's markdown, see lib/markdownColorSyntax.ts.

import { Mark, mergeAttributes } from "@tiptap/react";
import Highlight from "@tiptap/extension-highlight";
import {
  MARKER_COLORS,
  MARKER_TEXT_COLOR,
  isHexColor,
  normalizeColor,
  paletteColor,
} from "./editorColors";
import { registerColorSyntax } from "./markdownColorSyntax";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textColor: {
      setTextColor: (color: string) => ReturnType;
      unsetTextColor: () => ReturnType;
    };
  }
}

// ============================================
// TEXT COLOUR
// ============================================

export const TextColor = Mark.create({
  name: "textColor",

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          normalizeColor(element.getAttribute("data-text-color")),
        renderHTML: (attributes: Record<string, any>) =>
          isHexColor(attributes.color)
            ? {
                "data-text-color": attributes.color,
                style: `color: ${attributes.color}`,
              }
            : {},
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-text-color]",
        getAttrs: (element: HTMLElement | string) =>
          typeof element !== "string" &&
          normalizeColor(element.getAttribute("data-text-color"))
            ? null
            : false,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setTextColor:
        (color: string) =>
        ({ commands }) =>
          commands.setMark(this.name, { color }),

      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },

  addStorage() {
    return {
      markdown: {
        serialize: {
          open: (_state: any, mark: any) =>
            isHexColor(mark.attrs.color) ? `{c=${mark.attrs.color}}` : "",
          close: (_state: any, mark: any) =>
            isHexColor(mark.attrs.color) ? "{/c}" : "",
          mixable: true,
          expelEnclosingWhitespace: true,
        },
        parse: {
          setup: registerColorSyntax,
        },
      },
    };
  },
});

// ============================================
// MARKER (highlight with a colour)
// ============================================
// A marker without a colour is still saved as ==text== (older notes).

export const ColorHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const own = element.getAttribute("data-color");

          // Our own markup: any valid colour. Pasted HTML: palette colours only.
          return own
            ? normalizeColor(own)
            : paletteColor(element.style.backgroundColor, MARKER_COLORS);
        },
        renderHTML: (attributes: Record<string, any>) =>
          isHexColor(attributes.color)
            ? {
                "data-color": attributes.color,
                style: `background-color: ${attributes.color}; color: ${MARKER_TEXT_COLOR}`,
              }
            : {},
      },
    };
  },

  addStorage() {
    return {
      markdown: {
        serialize: {
          open: (_state: any, mark: any) =>
            isHexColor(mark.attrs.color) ? `{h=${mark.attrs.color}}` : "==",
          close: (_state: any, mark: any) =>
            isHexColor(mark.attrs.color) ? "{/h}" : "==",
          mixable: true,
          expelEnclosingWhitespace: true,
        },
        // "parse" stays the built-in one (==text==); the colour syntax is
        // registered by TextColor above.
      },
    };
  },
}).configure({ multicolor: true });