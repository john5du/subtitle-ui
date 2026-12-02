"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;

export type DialogSize = "sm" | "md" | "lg" | "xl";
type DialogDrawerSize = "md" | "lg" | "xl";

/** Fixed desktop width/height per size. Mobile stays bottom-sheet. */
export const dialogSizeClassName: Record<DialogSize, string> = {
  // Confirm + simple forms: fixed width, content height
  sm:
    "sm:h-auto sm:w-[min(32rem,94vw)] sm:max-w-[32rem] sm:max-h-[min(90vh,100%)]",
  // Search / pick lists: fixed frame
  md:
    "sm:h-[min(40rem,90vh)] sm:w-[min(42rem,94vw)] sm:max-h-[min(40rem,90vh)] sm:max-w-[42rem]",
  // Tables / batch / preview / logs: large fixed frame
  lg:
    "sm:h-[min(52rem,90vh)] sm:w-[min(56rem,94vw)] sm:max-h-[min(52rem,90vh)] sm:max-w-[56rem]",
  // Video playback preview
  xl:
    "sm:h-[min(90vh,56rem)] sm:w-[min(72rem,96vw)] sm:max-h-[min(90vh,56rem)] sm:max-w-[72rem]"
};

/** Side drawer desktop widths. Full-screen on mobile. */
const dialogDrawerSizeClassName: Record<DialogDrawerSize, string> = {
  // Movie subtitle manager
  md: "sm:w-[min(680px,94vw)] xl:w-[min(760px,88vw)]",
  // Default dense panel
  lg: "sm:w-[min(840px,94vw)] xl:w-[min(1040px,88vw)]",
  // TV series workspace
  xl: "sm:w-[min(840px,94vw)] xl:w-[min(1240px,92vw)]"
};

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "overlay-scrim-strong fixed inset-0 z-50 backdrop-blur-sm data-[state=open]:animate-fade-in-fast data-[state=closed]:animate-fade-out-fast",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const dialogCloseClassName =
  "ui-control surface-transition focus-ring-inset absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex h-8 w-8 items-center justify-center rounded-lg bg-transparent p-0 text-muted-foreground hover:bg-surface-subtle hover:text-foreground sm:right-5 sm:top-3.5";

function DialogCloseLabel() {
  const { t } = useI18n();
  return <span className="sr-only">{t("common.close")}</span>;
}

/**
 * Centered cinema-styled modal on sm+; bottom sheet on mobile.
 * Mirrors the page 3-surface hierarchy:
 *   Header/Footer: bg-sidebar/85 backdrop-blur-xl (like global top bar)
 *   Canvas: bg-background (like main workspace)
 *   Content blocks: surface-panel / bg-card (like cards & panels)
 */
const dialogContentBaseClassName =
  "fixed z-50 flex w-full flex-col gap-0 overflow-hidden border border-border/90 bg-background text-foreground shadow-[var(--shadow-dialog)] " +
  "inset-x-0 bottom-0 max-h-[min(92dvh,100%)] rounded-t-2xl border-b-0 p-0 " +
  "data-[state=open]:animate-slide-in-up data-[state=closed]:animate-slide-out-down " +
  "sm:inset-x-auto sm:bottom-auto sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl sm:border-b sm:p-0 " +
  "sm:data-[state=open]:animate-dialog-in sm:data-[state=closed]:animate-dialog-out";

type DialogContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  size?: DialogSize;
};

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, size = "sm", ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      data-dialog-content="true"
      data-dialog-size={size}
      className={cn(
        dialogContentBaseClassName,
        size !== "sm" && "h-[min(92dvh,100%)] isolate contain-paint",
        dialogSizeClassName[size],
        className
      )}
      {...props}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent"
        aria-hidden
      />
      {children}
      <DialogPrimitive.Close data-slot="close" className={dialogCloseClassName}>
        <X className="h-4 w-4" />
        <DialogCloseLabel />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

type DialogDrawerContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  size?: DialogDrawerSize;
};

const DialogDrawerContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogDrawerContentProps
>(({ className, children, size = "lg", ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      data-dialog-content="true"
      data-dialog-drawer-size={size}
      className={cn(
        "fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-screen max-w-none flex-col isolate overflow-hidden contain-paint border-l border-border bg-background text-foreground shadow-[var(--shadow-dialog)] data-[state=open]:animate-slide-in-right data-[state=closed]:animate-slide-out-right",
        dialogDrawerSizeClassName[size],
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        data-slot="close"
        className="ui-control surface-transition focus-ring-inset absolute right-5 top-4 z-50 flex h-8 w-8 items-center justify-center rounded-lg bg-transparent p-0 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
      >
        <X className="h-4 w-4" />
        <DialogCloseLabel />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogDrawerContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "relative flex shrink-0 flex-col space-y-1 border-b border-border/70 bg-sidebar/85 px-5 py-3.5 text-left backdrop-blur-xl sm:px-6 sm:py-4",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

/** Action row: stacked full-width on mobile; right-aligned Cancel → Primary on sm+. */
const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex shrink-0 flex-col-reverse gap-2 border-t border-border/70 bg-sidebar/75 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-end sm:gap-2 sm:px-6 sm:py-3.5",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

/** Scrollable main body between Header and Footer. */
const DialogBody = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5",
      className
    )}
    {...props}
  />
);
DialogBody.displayName = "DialogBody";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("min-w-0 [overflow-wrap:anywhere] pr-10 text-base font-semibold leading-6 tracking-tight text-foreground", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-xs text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogDrawerContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
};
