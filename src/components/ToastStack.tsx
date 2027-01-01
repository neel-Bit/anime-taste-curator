"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastItem {
  id: string;
  kind: "success" | "error" | "info";
  message: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2.5"
      aria-live="polite"
      aria-atomic="false"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const isError = toast.kind === "error";
          const Icon = isError
            ? AlertCircle
            : toast.kind === "success"
            ? CheckCircle2
            : Info;
          const iconColor = isError
            ? "text-rose-accent"
            : toast.kind === "success"
            ? "text-sage-accent"
            : "text-indigo-accent";

          return (
            <motion.div
              key={toast.id}
              role={isError ? "alert" : "status"}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border-muted bg-[#1B1F2A]/95 px-4 py-3 text-sm text-ink-primary shadow-2xl backdrop-blur-md"
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <p className="flex-1 leading-relaxed">{toast.message}</p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="rounded-md p-0.5 text-ink-secondary transition-colors hover:text-ink-primary"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
