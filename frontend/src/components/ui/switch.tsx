"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ className, checked = false, onCheckedChange, disabled, ...props }, ref) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      ref={ref}
      className={cn(
        "ui-switch focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      onClick={() => {
        if (disabled) {
          return;
        }
        onCheckedChange?.(!checked);
      }}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none flex h-7 w-12 items-center rounded-full p-1 transition-colors",
          checked ? "bg-primary" : "bg-surface-subtle ring-1 ring-inset ring-input"
        )}
      >
        <span
          className={cn(
            "h-5 w-5 rounded-full shadow-sm transition-transform",
            checked ? "translate-x-5 bg-primary-foreground" : "bg-input"
          )}
        />
      </span>
    </button>
  )
);
Switch.displayName = "Switch";

export { Switch };
