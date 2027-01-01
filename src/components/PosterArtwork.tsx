"use client";

import { useState } from "react";

interface PosterArtworkProps {
  src?: string;
  title: string;
  studio?: string;
  year?: number;
  className?: string;
  aspectClass?: string;
}

const PALETTES = [
  ["#20253A", "#131620", "#7C8CF8"],
  ["#2A231D", "#15161E", "#E5A95C"],
  ["#1A292A", "#12161E", "#6BC49A"],
  ["#29202B", "#14161E", "#C48BC2"],
  ["#1E2430", "#11141B", "#8FA5F2"],
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function PosterArtwork({
  src,
  title,
  studio,
  year,
  className = "",
  aspectClass = "aspect-[2/3]",
}: PosterArtworkProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);

  const [bgTop, bgBot, accent] = PALETTES[hashString(title) % PALETTES.length];
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden rounded-xl border border-border-muted p-4 ${aspectClass} ${className}`}
        style={{
          background: `radial-gradient(120% 80% at 80% 10%, ${accent}28 0%, transparent 60%), linear-gradient(165deg, ${bgTop} 0%, ${bgBot} 100%)`,
        }}
        role="img"
        aria-label={`${title} poster artwork`}
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-ink-secondary/90">
          <span>{year ?? "ANIME"}</span>
          <span
            className="h-2 w-2 rounded-full opacity-80"
            style={{ backgroundColor: accent }}
            aria-hidden="true"
          />
        </div>
        <div className="my-auto text-center">
          <div
            className="font-display text-4xl font-semibold tracking-tight opacity-35"
            style={{ color: accent }}
          >
            {initials || "K"}
          </div>
          <p className="mt-2 line-clamp-3 font-display text-sm font-medium leading-snug text-ink-primary/90">
            {title}
          </p>
        </div>
        <div className="truncate text-[10px] font-mono uppercase tracking-wider text-ink-secondary/80">
          {studio ?? "Curated Pick"}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-border-muted bg-surface-elevated ${aspectClass} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`Cover art for ${title}`}
        loading="lazy"
        onError={() => setFailedSrc(src ?? null)}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0E1015]/80 via-[#0E1015]/25 to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
