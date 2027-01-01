"use client";

import { useId, useState } from "react";
import { KeyRound, ShieldCheck, Trash2, X } from "lucide-react";
import { useNativeDialog } from "./useNativeDialog";
import type { ProviderConfig } from "@/lib/types";

interface ApiKeyDialogProps {
  open: boolean;
  onClose: () => void;
  config: ProviderConfig;
  hasServerGeminiKey: boolean;
  hasServerMalClientId: boolean;
  onSave: (next: ProviderConfig) => void;
  onClear: () => void;
}

export function ApiKeyDialog({
  open,
  onClose,
  config,
  hasServerGeminiKey,
  hasServerMalClientId,
  onSave,
  onClear,
}: ApiKeyDialogProps) {
  const dialogRef = useNativeDialog(open, onClose);
  const titleId = useId();
  const [draft, setDraft] = useState<ProviderConfig>(config);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="kura-dialog"
      style={{ maxWidth: "min(94vw, 560px)" }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border-muted px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-accent/15 text-indigo-accent">
            <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <h1 id={titleId} className="font-display text-lg font-semibold text-ink-primary">
              Bring Your Own API Key
            </h1>
            <p className="text-xs text-ink-secondary">
              Stored locally in your browser&apos;s <code className="font-mono">localStorage</code> only.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close API keys dialog"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-muted text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto px-6 py-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-sage-accent/25 bg-sage-accent/8 px-3.5 py-3 text-xs text-ink-secondary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-accent" aria-hidden="true" />
          <p className="leading-relaxed">
            Keys stay inside your browser and are sent only per-request over HTTPS to your Next.js API route.{" "}
            {hasServerGeminiKey && (
              <strong className="text-sage-accent">
                This deployment already has a server-side Gemini key configured.
              </strong>
            )}
          </p>
        </div>

        {/* Provider Switch */}
        <fieldset className="grid grid-cols-2 gap-2 rounded-xl border border-border-muted bg-canvas p-1">
          <legend className="visually-hidden">Select AI provider</legend>
          {(["gemini", "openai"] as const).map((p) => {
            const active = draft.provider === p;
            return (
              <label
                key={p}
                className={`cursor-pointer rounded-lg px-3 py-2 text-center text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-surface-elevated text-ink-primary shadow-sm"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <input
                  type="radio"
                  name="llm-provider"
                  value={p}
                  checked={active}
                  onChange={() => setDraft({ ...draft, provider: p })}
                  className="sr-only"
                />
                {p === "gemini" ? "Google Gemini SDK" : "OpenAI-Compatible"}
              </label>
            );
          })}
        </fieldset>

        {draft.provider === "gemini" ? (
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="byok-gemini-key"
                className="mb-1.5 block text-xs font-medium text-ink-primary"
              >
                Gemini API Key
              </label>
              <input
                id="byok-gemini-key"
                type="password"
                autoComplete="off"
                value={draft.geminiApiKey ?? ""}
                onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                placeholder={hasServerGeminiKey ? "Using server key (optional override)" : "AIza…"}
                className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="byok-gemini-model"
                className="mb-1.5 block text-xs font-medium text-ink-primary"
              >
                Gemini Model
              </label>
              <input
                id="byok-gemini-model"
                type="text"
                value={draft.geminiModel ?? "gemini-helium"}
                onChange={(e) => setDraft({ ...draft, geminiModel: e.target.value })}
                placeholder="gemini-helium"
                className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary focus:border-indigo-accent focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-ink-secondary">
                Defaults to <code className="font-mono">gemini-helium</code> (current fast replacement for deprecated <code className="font-mono">gemini-2.5-flash</code>).
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="byok-openai-base"
                className="mb-1.5 block text-xs font-medium text-ink-primary"
              >
                Base URL
              </label>
              <input
                id="byok-openai-base"
                type="url"
                value={draft.openaiBaseUrl ?? ""}
                onChange={(e) => setDraft({ ...draft, openaiBaseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="byok-openai-key"
                className="mb-1.5 block text-xs font-medium text-ink-primary"
              >
                API Key
              </label>
              <input
                id="byok-openai-key"
                type="password"
                autoComplete="off"
                value={draft.openaiApiKey ?? ""}
                onChange={(e) => setDraft({ ...draft, openaiApiKey: e.target.value })}
                placeholder="sk-…"
                className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="byok-openai-model"
                className="mb-1.5 block text-xs font-medium text-ink-primary"
              >
                Model Name
              </label>
              <input
                id="byok-openai-model"
                type="text"
                value={draft.openaiModel ?? "gpt-4o-mini"}
                onChange={(e) => setDraft({ ...draft, openaiModel: e.target.value })}
                placeholder="gpt-4o-mini"
                className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary focus:border-indigo-accent focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="border-t border-border-muted/70 pt-4">
          <label
            htmlFor="byok-mal-client-id"
            className="mb-1.5 block text-xs font-medium text-ink-primary"
          >
            Optional: MyAnimeList Client ID (for public MAL username sync)
          </label>
          <input
            id="byok-mal-client-id"
            type="text"
            autoComplete="off"
            value={draft.malClientId ?? ""}
            onChange={(e) => setDraft({ ...draft, malClientId: e.target.value })}
            placeholder={
              hasServerMalClientId
                ? "Server MAL_CLIENT_ID configured (optional override)"
                : "32-char MAL API Client ID"
            }
            className="h-10 w-full rounded-xl border border-border-strong/80 bg-canvas px-3.5 font-mono text-xs text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onClear();
              onClose();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-muted px-3 text-xs font-medium text-rose-accent transition-colors hover:border-rose-accent/40 hover:bg-rose-accent/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Saved
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-border-muted bg-canvas px-4 text-sm font-medium text-ink-secondary hover:text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92"
            >
              Save Settings
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
