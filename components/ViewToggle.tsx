"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignJustify,
  Check,
  ChevronDown,
  Clock,
  LayoutDashboard,
  LayoutGrid,
  List,
  Tag,
} from "lucide-react";
import type { NoteView } from "@/lib/useNoteView";

interface ViewToggleProps {
  value: NoteView;
  onChange: (view: NoteView) => void;
}

const OPTIONS: {
  id: NoteView;
  label: string;
  hint: string;
  Icon: typeof List;
}[] = [
  { id: "list", label: "List", hint: "One card per row", Icon: List },
  { id: "grid", label: "Grid", hint: "Tiles, side by side", Icon: LayoutGrid },
  {
    id: "compact",
    label: "Compact",
    hint: "One line per note",
    Icon: AlignJustify,
  },
  {
    id: "masonry",
    label: "Masonry",
    hint: "Tiles in natural height",
    Icon: LayoutDashboard,
  },
  { id: "timeline", label: "Timeline", hint: "Grouped by date", Icon: Clock },
  {
    id: "category",
    label: "By category",
    hint: "Grouped by category",
    Icon: Tag,
  },
];

export default function ViewToggle({ value, onChange }: ViewToggleProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const current = OPTIONS.find((o) => o.id === value) ?? OPTIONS[0];

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return;

    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Change layout, current: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className="tap-scale flex h-9 items-center gap-2 rounded-control border-theme border-border bg-surface-solid px-3 text-[13px] font-medium text-ink shadow-card transition-colors hover:bg-accent-soft"
      >
        <current.Icon className="h-4 w-4 text-accent" strokeWidth={2} />
        {current.label}
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-faint transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={2.25}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Note layout"
          className="absolute right-0 z-20 mt-1.5 w-56 animate-fade-in rounded-card border-theme border-border bg-surface-solid p-1 shadow-card-hover"
        >
          {OPTIONS.map(({ id, label, hint, Icon }) => {
            const active = id === value;

            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(id);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink hover:bg-accent-soft"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />

                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium leading-tight">
                    {label}
                  </span>
                  <span className="block text-[11.5px] leading-tight text-ink-faint">
                    {hint}
                  </span>
                </span>

                {active && <Check className="h-4 w-4" strokeWidth={2.25} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
