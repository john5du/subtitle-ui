"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Pager } from "@/lib/types";
import { cn } from "@/lib/utils";

import { ClearableSearchInput } from "./clearable-search-input";
import { SpinnerIcon } from "./pending-state";
import { PagerView } from "./pager-view";
import { useDebouncedDraftQuery } from "./use-debounced-draft-query";

export function LibraryListShell({
  title,
  query,
  onQueryChange,
  searchAriaLabel,
  searchPlaceholder,
  sortControl,
  onRefresh,
  refreshing,
  refreshDisabled,
  refreshLabel,
  pending,
  pager,
  onSetPage,
  children
}: {
  title?: string;
  query: string;
  onQueryChange: (value: string) => void;
  searchAriaLabel: string;
  searchPlaceholder: string;
  sortControl: ReactNode;
  onRefresh: () => void | Promise<void>;
  refreshing: boolean;
  refreshDisabled: boolean;
  refreshLabel: string;
  pending: boolean;
  pager: Pager;
  onSetPage: (page: number) => void;
  children: ReactNode;
}) {
  const [draftQuery, setDraftQuery] = useDebouncedDraftQuery(query, onQueryChange);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const hasMultiplePages = Math.max(1, pager.totalPages) > 1;
  const busy = pending || refreshing;

  useEffect(() => {
    scrollViewportRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pager.page]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" aria-busy={busy || undefined}>
      {/* Lightweight filter & sort bar (no double topbar) */}
      <div className="shrink-0 px-4 pt-4 pb-2 sm:px-6">
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            {title ? (
              <div className="flex min-w-0 items-baseline gap-2">
                <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{title}</h1>
                {pager.total > 0 ? (
                  <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                    {pager.total}
                  </span>
                ) : null}
              </div>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => void onRefresh()}
              disabled={refreshDisabled}
              aria-label={refreshLabel}
              title={refreshLabel}
            >
              {busy ? <SpinnerIcon className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
            </Button>
          </div>

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <ClearableSearchInput
              value={draftQuery}
              onChange={setDraftQuery}
              aria-label={searchAriaLabel}
              placeholder={searchPlaceholder}
            />
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {sortControl}
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <ScrollArea viewportRef={scrollViewportRef} className="min-h-0 flex-1">
          <div className={cn("px-4 pt-3 sm:px-6 sm:pt-4", hasMultiplePages ? "pb-24" : "pb-6")}>
            {children}
          </div>
        </ScrollArea>
        <PagerView pager={pager} onSetPage={onSetPage} disabled={pending} variant="floating" />
      </div>
    </div>
  );
}
