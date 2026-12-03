"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CircleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

type BubblePos = { top: number; left: number; width: number };

function measureBubbleSize(text: string, isStatus: boolean): { width: number; height: number } {
  if (typeof document === "undefined") {
    return { width: Math.min(isStatus ? 160 : 280, Math.max(48, text.length * 8 + 20)), height: 32 };
  }
  const el = document.createElement("div");
  el.style.cssText = [
    "position:fixed",
    "visibility:hidden",
    "pointer-events:none",
    "left:-9999px",
    "top:0",
    "z-index:-1",
    "box-sizing:border-box",
    isStatus ? "padding:8px 12px" : "padding:8px 10px",
    "font-size:12px",
    "line-height:1.5",
    "font-weight:400",
    isStatus ? "width:max-content;white-space:nowrap" : "max-width:min(20rem,calc(100vw - 1rem));white-space:normal"
  ].join(";");
  el.textContent = text;
  document.body.appendChild(el);
  const rect = el.getBoundingClientRect();
  document.body.removeChild(el);
  return {
    width: Math.max(48, Math.ceil(rect.width)),
    height: Math.max(28, Math.ceil(rect.height))
  };
}

function bubbleStyle(anchor: DOMRect, text: string, isStatus: boolean): BubblePos {
  const gap = 8;
  const viewportPad = 8;
  const size = measureBubbleSize(text, isStatus);
  const width = size.width;
  const height = size.height;
  const spaceBelow = window.innerHeight - anchor.bottom;
  const spaceAbove = anchor.top;
  const placeBelow =
    spaceBelow >= height + gap || spaceBelow >= spaceAbove;
  const top = placeBelow
    ? anchor.bottom + gap
    : Math.max(viewportPad, anchor.top - gap - height);
  let left = isStatus ? anchor.right - width : anchor.left + (anchor.width - width) / 2;
  if (width + viewportPad * 2 <= window.innerWidth) {
    left = Math.min(Math.max(viewportPad, left), window.innerWidth - width - viewportPad);
  } else {
    left = viewportPad;
  }
  return { top, left, width };
}

export type DialogHelpTipProps = {
  /** Help / explanatory copy shown in the bubble. */
  text: string;
  /** Accessible label for the trigger (defaults to text). */
  label?: string;
  className?: string;
  variant?: "help" | "status";
  icon?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional multi-line content instead of plain text. */
  children?: ReactNode;
};

/**
 * Exclamation icon + popover bubble for functional help copy.
 * Prefer this over long DialogDescription paragraphs for non-critical explanations.
 */
export function DialogHelpTip({
  text, label, className, variant = "help", icon, open: controlledOpen, onOpenChange, children
}: DialogHelpTipProps) {
  const tipId = useId();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = onOpenChange ?? setLocalOpen;
  const isStatus = variant === "status";
  const [pos, setPos] = useState<BubblePos | null>(null);
  const content = children ?? text;

  function openBubble() {
    const anchor = buttonRef.current?.getBoundingClientRect();
    if (!anchor) {
      return;
    }
    setPos(bubbleStyle(anchor, text, isStatus));
    setOpen(true);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    function reposition() {
      const anchor = buttonRef.current?.getBoundingClientRect();
      if (!anchor) {
        return;
      }
      setPos(bubbleStyle(anchor, text, isStatus));
    }

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (buttonRef.current?.contains(target) || bubbleRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
      setPos(null);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (!isStatus) {
          event.preventDefault();
          event.stopPropagation();
          buttonRef.current?.focus();
        }
        setOpen(false);
        setPos(null);
      }
    }

    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isStatus, open, setOpen, text]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn(
          "inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isStatus
            ? "h-7 w-7 rounded-lg hover:bg-surface-subtle"
            : "ui-control h-5 w-5 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground",
          open && (isStatus ? "bg-surface-subtle" : "bg-muted text-foreground"),
          className
        )}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? tipId : undefined}
        aria-label={label ?? text}
        onClick={() => {
          if (open) {
            setOpen(false);
            setPos(null);
          } else {
            openBubble();
          }
        }}
      >
        {icon ?? <CircleAlert className="h-3.5 w-3.5" aria-hidden />}
      </button>
      {typeof document !== "undefined" && open && pos
        ? createPortal(
            <div
              ref={bubbleRef}
              id={tipId}
              role="tooltip"
              className={cn(
                "fixed z-[200] rounded-xl border border-border/90 bg-popover/95 px-3 text-left text-xs font-normal text-popover-foreground shadow-[var(--shadow-menu)] backdrop-blur-xl",
                isStatus ? "w-max max-w-none py-2 leading-none" : "max-w-[min(20rem,calc(100vw-1rem))] py-2.5 leading-relaxed"
              )}
              style={{ top: pos.top, left: pos.left, width: pos.width }}
            >
              {typeof content === "string"
                ? <p className={isStatus ? "whitespace-nowrap" : "whitespace-pre-wrap"}>{content}</p>
                : content}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
