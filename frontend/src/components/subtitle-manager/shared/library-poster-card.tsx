"use client";

import { memo, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { PosterThumbnail } from "./poster-thumbnail";

export type PosterBadgeTone = "default" | "warning" | "success";

export interface LibraryPosterCardProps {
  title: string;
  subtitle?: string | number | null;
  posterUrl?: string;
  badge: ReactNode;
  badgeTone?: PosterBadgeTone;
  status?: ReactNode;
  ariaLabel: string;
  operationLocked: boolean;
  onOpen: () => void;
}

export const LibraryPosterCard = memo(function LibraryPosterCard({
  title,
  subtitle,
  posterUrl,
  badge,
  badgeTone = "default",
  status,
  ariaLabel,
  operationLocked,
  onOpen
}: LibraryPosterCardProps) {
  const badgeClass =
    badgeTone === "warning"
      ? "poster-badge-warning"
      : badgeTone === "success"
        ? "poster-badge-success"
        : "poster-badge";

  return (
    <div className="flex w-full min-w-0 self-start flex-col">
      <button
        type="button"
        className="group focus-ring flex w-full min-w-0 flex-col rounded-xl text-left focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-65"
        aria-label={ariaLabel}
        disabled={operationLocked}
        onClick={onOpen}
      >
        <div className="cinema-poster-frame relative w-full overflow-hidden rounded-xl border border-border/60 bg-card group-hover:border-primary/50">
          <PosterThumbnail
            src={posterUrl}
            className="aspect-[2/3] w-full rounded-none border-0"
            imageClassName="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            sizes="(max-width: 420px) 100vw, (max-width: 768px) 50vw, 220px"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
            aria-hidden
          />
          {status}
          <span
            className={cn(
              badgeClass,
              "absolute bottom-2.5 right-2.5 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold leading-4 tracking-tight shadow-sm"
            )}
            aria-hidden
          >
            {badge}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 px-1 pt-2.5">
          <p
            className="line-clamp-2 min-w-0 text-sm font-medium leading-5 text-foreground transition-colors group-hover:text-primary"
            title={title}
          >
            {title || "-"}
          </p>
          {subtitle ? <span className="text-xs text-muted-foreground">{subtitle}</span> : null}
        </div>
      </button>
    </div>
  );
});

LibraryPosterCard.displayName = "LibraryPosterCard";
