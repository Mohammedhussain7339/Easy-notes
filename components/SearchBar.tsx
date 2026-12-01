"use client";

import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;

  if (!el) return false;

  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "Search notes",
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd + K, or "/" while not typing somewhere else, focuses the search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const isSlash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey;

      if (isCmdK || (isSlash && !isTypingTarget(e.target))) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint"
        strokeWidth={2}
      />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Esc: clear first, then leave the field
          if (e.key === "Escape") {
            if (value) onChange("");
            else inputRef.current?.blur();
          }
        }}
        aria-keyshortcuts="Control+K Meta+K /"
        placeholder={placeholder}
        className="h-12 w-full rounded-control border-theme border-border bg-surface-solid pl-11 pr-11 text-[15px] text-ink shadow-card backdrop-blur-theme placeholder:text-ink-faint focus:border-accent"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="tap-scale absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-faint hover:bg-accent-soft hover:text-accent"
        >
          <X className="h-4 w-4" strokeWidth={2.25} />
        </button>
      )}
    </div>
  );
}