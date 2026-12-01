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
  const showPager = Math.max(1, pager.totalPages) > 1 || pager.total > 0;
  const busy = pending || refreshing;

  useEffect(() => {
    scrollViewportRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pager.page]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" aria-busy={busy || undefined}>
      {/* Sticky cinema toolbar */}
      <header className="shrink-0 bg-background/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:flex lg:h-16 lg:items-center lg:py-0">
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {title ? (
              <div className="flex min-w-0 items-baseline gap-2.5">
                <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">{title}</h1>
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
              className="hidden text-muted-foreground hover:text-foreground lg:inline-flex"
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
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <ScrollArea viewportRef={scrollViewportRef} className="min-h-0 flex-1">
          <div className={cn("px-4 py-4 sm:px-6 sm:py-5", showPager && "pb-6")}>{children}</div>
        </ScrollArea>
        <div className="shrink-0 bg-background/90 px-2 backdrop-blur-sm">
          <PagerView pager={pager} onSetPage={onSetPage} disabled={pending} />
        </div>
      </div>
    </div>
  );
}
