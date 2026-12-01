"use client";

import { useRef, useState } from "react";
import { ArrowUpDown, Check, ChevronDown, Pin } from "lucide-react";
import { useDismiss } from "@/lib/useDismiss";
import type { SortKey, SortOptions } from "@/lib/notesFilter";

interface SortMenuProps {
  value: SortOptions;
  onChange: (next: SortOptions) => void;
}

const OPTIONS: { id: SortKey; label: string; short: string }[] = [
  { id: "updated", label: "Last updated", short: "Updated" },
  { id: "created", label: "Date created", short: "Created" },
  { id: "title", label: "Title (A\u2013Z)", short: "Title" },
];

export default function SortMenu({ value, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useDismiss(rootRef, open, () => setOpen(false));

  const current = OPTIONS.find((o) => o.id === value.sort) ?? OPTIONS[0];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Sort notes, current: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className="tap-scale flex h-9 items-center gap-2 rounded-control border-theme border-border bg-surface-solid px-3 text-[13px] font-medium text-ink shadow-card transition-colors hover:bg-accent-soft"
      >
        <ArrowUpDown className="h-4 w-4 text-accent" strokeWidth={2} />
        {current.short}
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
          aria-label="Sort notes"
          className="absolute right-0 z-20 mt-1.5 w-56 animate-fade-in rounded-card border-theme border-border bg-surface-solid p-1 shadow-card-hover"
        >
          {OPTIONS.map(({ id, label }) => {
            const active = id === value.sort;

            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange({ ...value, sort: id });
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink hover:bg-accent-soft"
                }`}
              >
                {label}
                {active && <Check className="h-4 w-4" strokeWidth={2.25} />}
              </button>
            );
          })}

          <div className="my-1 h-px bg-border" />

          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={value.pinnedFirst}
            onClick={() => onChange({ ...value, pinnedFirst: !value.pinnedFirst })}
            className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-[13.5px] font-medium text-ink transition-colors hover:bg-accent-soft"
          >
            <Pin className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="flex-1">Pinned first</span>
            {value.pinnedFirst && (
              <Check className="h-4 w-4 text-accent" strokeWidth={2.25} />
            )}
          </button>
        </div>
      )}
    </div>
  );
}