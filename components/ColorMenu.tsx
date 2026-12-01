"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import type { ColorOption } from "@/lib/editorColors";

interface ColorMenuProps {
  label: string; // "Text color" / "Marker"
  icon: ReactNode;
  options: ColorOption[];
  current: string | null; // colour at the cursor, if any
  active: boolean;
  disabled?: boolean;
  clearLabel: string;
  onPick: (value: string) => void;
  onClear: () => void;
}

// Toolbar button + small swatch popover. The popover is position: fixed so the
// toolbar's horizontal scroll area can't clip it (same approach as HeadingMenu).
export default function ColorMenu({
  label,
  icon,
  options,
  current,
  active,
  disabled,
  clearLabel,
  onPick,
  onClear,
}: ColorMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const close = () => setOpen(false);

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);

    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();

    if (rect) {
      setPosition({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 232)),
      });
    }

    setOpen(true);
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        title={label}
        disabled={disabled}
        // Keep the cursor / selection in the editor
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggle}
        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition disabled:opacity-30 ${
          active ? "bg-accent-soft text-ink" : "text-ink-soft hover:bg-accent-soft"
        }`}>
        {icon}

        {/* Shows the colour at the cursor */}
        <span
          aria-hidden
          className="absolute inset-x-2 bottom-[3px] h-[3px] rounded-full"
          style={{ backgroundColor: current ?? "transparent" }}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[90]"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setOpen(false)}
          />

          <div
            role="menu"
            aria-label={label}
            style={{ top: position.top, left: position.left }}
            className="fixed z-[91] w-56 rounded-xl border border-border bg-canvas p-3 shadow-xl">
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">
              {label}
            </p>

            <div className="grid grid-cols-4 gap-2">
              {options.map((option) => {
                const selected = current === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="menuitem"
                    aria-label={option.name}
                    title={option.name}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onPick(option.value);
                      setOpen(false);
                    }}
                    style={{ backgroundColor: option.value }}
                    className={`flex h-9 items-center justify-center rounded-lg border border-black/10 transition active:scale-95 ${
                      selected
                        ? "ring-2 ring-ink ring-offset-2 ring-offset-canvas"
                        : ""
                    }`}>
                    {selected && (
                      <Check
                        className="h-4 w-4 text-black/70"
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="menuitem"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onClear();
                setOpen(false);
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border py-1.5 text-[12.5px] font-medium text-ink-soft transition hover:bg-accent-soft">
              <X className="h-3.5 w-3.5" strokeWidth={2.25} />
              {clearLabel}
            </button>
          </div>
        </>
      )}
    </>
  );
}