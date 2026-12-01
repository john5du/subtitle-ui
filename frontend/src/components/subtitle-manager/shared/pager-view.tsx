import { useId, useMemo, useState, type KeyboardEvent } from "react";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import type { Pager } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PageToken = number | "ellipsis-left" | "ellipsis-right";

function buildPageTokens(current: number, total: number): PageToken[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const tokens: PageToken[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) {
    tokens.push("ellipsis-left");
  }
  for (let p = left; p <= right; p += 1) {
    tokens.push(p);
  }
  if (right < total - 1) {
    tokens.push("ellipsis-right");
  }
  tokens.push(total);
  return tokens;
}

export function PagerView({
  pager,
  onSetPage,
  disabled = false,
  variant = "inline"
}: {
  pager: Pager;
  onSetPage: (page: number) => void;
  disabled?: boolean;
  variant?: "inline" | "floating";
}) {
  const { t } = useI18n();
  const totalPages = Math.max(1, pager.totalPages);
  const [jumpDraft, setJumpDraft] = useState(String(pager.page));
  const jumpInputId = useId();

  const [previousPage, setPreviousPage] = useState(pager.page);
  if (previousPage !== pager.page) {
    setPreviousPage(pager.page);
    setJumpDraft(String(pager.page));
  }

  const pageTokens = useMemo(() => buildPageTokens(pager.page, totalPages), [pager.page, totalPages]);

  if (variant === "floating" && totalPages <= 1) {
    return null;
  }

  if (totalPages <= 1 && pager.total <= 0) {
    return null;
  }

  function commitJump() {
    const next = Number.parseInt(jumpDraft, 10);
    if (!Number.isFinite(next)) {
      setJumpDraft(String(pager.page));
      return;
    }
    const clamped = Math.min(Math.max(next, 1), totalPages);
    if (clamped !== pager.page) {
      onSetPage(clamped);
    } else {
      setJumpDraft(String(pager.page));
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      commitJump();
    }
  }

  const jumpAria = t("pager.gotoAria", { page: pager.page, totalPages });
  const prevLabel = t("pager.prev");
  const nextLabel = t("pager.next");
  const isFloating = variant === "floating";

  return (
    <div
      className={cn(
        isFloating
          ? "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          : "flex shrink-0 justify-center px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      )}
    >
      <nav
        aria-label={t("pager.summary", { page: pager.page, totalPages, total: pager.total })}
        className={cn(
          "pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border px-1.5 py-1.5 transition-shadow",
          isFloating
            ? "bg-popover/85 shadow-[var(--shadow-dialog)] backdrop-blur-xl"
            : "bg-surface-subtle/70"
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:opacity-35"
          disabled={disabled || pager.page <= 1}
          onClick={() => onSetPage(pager.page - 1)}
          aria-label={prevLabel}
          title={prevLabel}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {/* Mobile compact indicator */}
        <span className="px-2 font-mono text-xs font-medium tabular-nums text-foreground sm:hidden">
          {pager.page} / {totalPages}
        </span>

        {/* Desktop page number pills */}
        <div className="hidden items-center gap-0.5 sm:flex">
          {pageTokens.map((token) => {
            if (typeof token !== "number") {
              return (
                <span key={token} className="flex h-8 w-7 items-center justify-center text-xs text-foreground-subtle" aria-hidden>
                  …
                </span>
              );
            }
            const active = token === pager.page;
            return (
              <button
                key={token}
                type="button"
                disabled={disabled || active}
                aria-current={active ? "page" : undefined}
                onClick={() => onSetPage(token)}
                className={cn(
                  "surface-transition focus-ring-inset flex h-8 min-w-8 items-center justify-center rounded-full px-2 font-mono text-xs font-medium tabular-nums",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
                )}
              >
                {token}
              </button>
            );
          })}
        </div>

        {/* Optional quick jump input for large libraries */}
        {totalPages > 7 ? (
          <div className="hidden items-center gap-1 border-l border-border pl-2 pr-1 md:flex">
            <label className="sr-only" htmlFor={jumpInputId}>
              {jumpAria}
            </label>
            <Input
              id={jumpInputId}
              inputMode="numeric"
              pattern="[0-9]*"
              className="h-7 w-12 rounded-full border-border bg-background/60 px-1.5 text-center font-mono text-xs"
              value={jumpDraft}
              disabled={disabled}
              aria-label={jumpAria}
              onChange={(event) => setJumpDraft(event.target.value.replace(/[^0-9]/g, ""))}
              onBlur={commitJump}
              onKeyDown={onKeyDown}
            />
          </div>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:opacity-35"
          disabled={disabled || pager.page >= totalPages}
          onClick={() => onSetPage(pager.page + 1)}
          aria-label={nextLabel}
          title={nextLabel}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </nav>
    </div>
  );
}
