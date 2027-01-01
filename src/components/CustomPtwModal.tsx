"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { FileUp, ListOrdered, Loader2, Sparkles, Upload, X } from "lucide-react";
import { parseAnyPtwInput, parseMalFile } from "@/lib/parsers";
import { useNativeDialog } from "./useNativeDialog";
import type { AnimeEntry } from "@/lib/types";

interface CustomPtwModalProps {
  open: boolean;
  onClose: () => void;
  watchHistoryCount: number;
  isSubmitting: boolean;
  onSubmit: (entries: AnimeEntry[], onlyCustom: boolean) => Promise<boolean | void>;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
}

const EXAMPLE_PTW = `Pluto
The Tatami Galaxy
https://myanimelist.net/anime/323/Paranoia_Agent
- [ ] Serial Experiments Lain
- [ ] Mononoke
Kaiba [short, directed by Yuasa]`;

export function CustomPtwModal({
  open,
  onClose,
  watchHistoryCount,
  isSubmitting,
  onSubmit,
  onNotify,
}: CustomPtwModalProps) {
  const dialogRef = useNativeDialog(open, onClose);
  const titleId = useId();
  const textareaId = useId();
  const fileId = useId();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState("");
  const [uploadedEntries, setUploadedEntries] = useState<AnimeEntry[] | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [onlyCustom, setOnlyCustom] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const previewResult = useMemo(() => {
    if (uploadedEntries) {
      return { entries: uploadedEntries, error: null as string | null };
    }
    if (!rawText.trim()) {
      return { entries: [] as AnimeEntry[], error: null as string | null };
    }
    try {
      return { entries: parseAnyPtwInput(rawText), error: null as string | null };
    } catch (err) {
      return {
        entries: [] as AnimeEntry[],
        error: err instanceof Error ? err.message : "Could not parse input.",
      };
    }
  }, [rawText, uploadedEntries]);

  const handleFile = useCallback(
    async (file: File) => {
      try {
        const lower = file.name.toLowerCase();
        let parsed: AnimeEntry[];
        if (lower.endsWith(".json")) {
          parsed = parseAnyPtwInput(await file.text());
        } else if (lower.endsWith(".xml") || lower.endsWith(".gz") || lower.endsWith(".gzip")) {
          const all = await parseMalFile(file);
          const ptwOnly = all.filter((e) => e.status === "PLAN_TO_WATCH");
          parsed = (ptwOnly.length > 0 ? ptwOnly : all).map((e) => ({
            ...e,
            key: `ptw:${e.key}`,
            status: "PLAN_TO_WATCH" as const,
            score: 0,
            isCustomPtw: true,
          }));
        } else {
          parsed = parseAnyPtwInput(await file.text());
        }
        setUploadedEntries(parsed);
        setUploadedName(file.name);
        setRawText("");
      } catch (err) {
        onNotify(
          "error",
          err instanceof Error ? err.message : "Could not parse uploaded PTW file."
        );
      }
    },
    [onNotify]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewResult.entries.length === 0) {
      onNotify("error", "Paste or upload at least one Plan-to-Watch title first.");
      return;
    }
    const ok = await onSubmit(previewResult.entries, onlyCustom);
    if (ok !== false) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="kura-dialog"
      style={{ maxWidth: "min(94vw, 620px)" }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border-muted px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-accent/15 text-amber-accent">
            <ListOrdered className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="font-display text-lg font-semibold text-ink-primary">
              Rank Any Plan-to-Watch List
            </h1>
            <p className="text-xs text-ink-secondary">
              Scored against your {watchHistoryCount} synced/imported watch-history entries.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Plan-to-Watch ranker"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-muted text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-6 py-5">
        {/* Drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) await handleFile(f);
          }}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-xs transition-colors ${
            isDragging
              ? "border-indigo-accent bg-indigo-accent/10"
              : "border-border-strong/80 bg-canvas/60"
          }`}
        >
          <div className="flex items-center gap-2.5 text-ink-secondary">
            <Upload className="h-4 w-4 shrink-0 text-indigo-accent" aria-hidden="true" />
            <span>
              {uploadedName ? (
                <>
                  Loaded <strong className="text-ink-primary">{uploadedName}</strong> (
                  {uploadedEntries?.length ?? 0} titles)
                </>
              ) : (
                "Drop .txt, .csv, .tsv, .json, .xml, or .xml.gz"
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {uploadedName && (
              <button
                type="button"
                onClick={() => {
                  setUploadedEntries(null);
                  setUploadedName(null);
                }}
                className="text-xs text-rose-accent hover:underline"
              >
                Clear
              </button>
            )}
            <label
              htmlFor={fileId}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink-primary hover:border-indigo-accent/60"
            >
              <FileUp className="h-3.5 w-3.5 text-indigo-accent" aria-hidden="true" />
              Browse
              <input
                id={fileId}
                ref={fileRef}
                type="file"
                accept=".txt,.csv,.tsv,.json,.xml,.gz,.gzip"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await handleFile(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {/* Paste anything */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor={textareaId} className="text-xs font-medium text-ink-primary">
              Or paste in any format (lines, commas, bullets, checkboxes, MAL/AniList URLs, CSV, JSON, XML)
            </label>
            <button
              type="button"
              onClick={() => {
                setUploadedEntries(null);
                setUploadedName(null);
                setRawText(EXAMPLE_PTW);
              }}
              className="text-[11px] font-medium text-indigo-accent hover:underline"
            >
              Try example
            </button>
          </div>
          <textarea
            id={textareaId}
            rows={7}
            value={rawText}
            onChange={(e) => {
              setUploadedEntries(null);
              setUploadedName(null);
              setRawText(e.target.value);
            }}
            placeholder={EXAMPLE_PTW}
            className="w-full resize-y rounded-xl border border-border-strong/80 bg-canvas p-3.5 font-mono text-xs leading-relaxed text-ink-primary placeholder:text-ink-secondary/55 focus:border-indigo-accent focus:outline-none"
          />
          <div className="flex items-center justify-between text-xs">
            {previewResult.error ? (
              <span className="text-rose-accent">{previewResult.error}</span>
            ) : previewResult.entries.length > 0 ? (
              <span className="font-mono text-sage-accent">
                Detected {previewResult.entries.length} Plan-to-Watch{" "}
                {previewResult.entries.length === 1 ? "title" : "titles"}
              </span>
            ) : (
              <span className="text-ink-secondary">
                Your existing watched history and scores stay untouched.
              </span>
            )}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border-muted bg-canvas/60 px-4 py-3 text-xs text-ink-primary">
          <input
            type="checkbox"
            checked={onlyCustom}
            onChange={(e) => setOnlyCustom(e.target.checked)}
            className="h-4 w-4 rounded accent-indigo-accent"
          />
          <span>
            <strong>Rank ONLY this list</strong> — show the top picks strictly from the titles you provided above
          </span>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-xl border border-border-muted bg-canvas px-4 text-sm font-medium text-ink-secondary hover:text-ink-primary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || previewResult.entries.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            Rank Against My History
          </button>
        </div>
      </form>
    </dialog>
  );
}
