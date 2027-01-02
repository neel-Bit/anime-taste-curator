"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { ANILIST_GENRES } from "@/lib/vibe-parser";

interface GenreMultiSelectProps {
  selected: string[];
  onChange: (genres: string[]) => void;
  disabled?: boolean;
}

export function GenreMultiSelect({
  selected,
  onChange,
  disabled = false,
}: GenreMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const toggleGenre = (genre: string) => {
    if (selected.includes(genre)) {
      onChange(selected.filter((g) => g !== genre));
    } else {
      onChange([...selected, genre]);
    }
  };

  const label =
    selected.length === 0
      ? "Genres"
      : selected.length === 1
      ? selected[0]
      : `${selected.length} genres`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-10 min-w-[118px] items-center justify-between gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
          selected.length > 0
            ? "border-[#9AE61F]/55 bg-[#9AE61F]/14 text-[#9AE61F]"
            : "border-white/10 bg-black text-white hover:border-white/25"
        } disabled:opacity-55`}
      >
        <span className="truncate">{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-label="Filter by genres"
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-64 rounded-2xl border border-border-strong/80 bg-surface p-2 shadow-2xl sm:left-auto sm:right-0"
        >
          <div className="mb-1.5 flex items-center justify-between px-2 py-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
              Select genres
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-medium text-indigo-accent hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid max-h-64 grid-cols-1 gap-0.5 overflow-y-auto pr-0.5">
            {ANILIST_GENRES.map((genre) => {
              const active = selected.includes(genre);
              return (
                <button
                  key={genre}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => toggleGenre(genre)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? "bg-indigo-accent/14 font-medium text-ink-primary"
                      : "text-ink-secondary hover:bg-canvas/80 hover:text-ink-primary"
                  }`}
                >
                  <span>{genre}</span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                      active
                        ? "border-indigo-accent bg-indigo-accent text-[#0E1015]"
                        : "border-border-strong bg-canvas"
                    }`}
                    aria-hidden="true"
                  >
                    {active && <Check className="h-3 w-3 stroke-[2.5]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
