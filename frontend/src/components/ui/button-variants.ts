import { cva, type VariantProps } from "class-variance-authority";

export const buttonVariants = cva(
  "ui-control surface-transition focus-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border font-sans font-medium text-sm disabled:cursor-not-allowed disabled:opacity-55",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:brightness-95 active:brightness-90",
        outline: "border-input bg-transparent text-foreground hover:bg-surface-subtle hover:text-foreground active:bg-surface-strong",
        secondary: "border-border bg-surface-subtle text-foreground hover:bg-surface-hover active:bg-surface-strong",
        ghost: "border-transparent text-foreground hover:bg-surface-subtle active:bg-surface-strong",
        link: "rounded-sm border-transparent text-foreground underline-offset-4 hover:underline"
      },
      size: {
        default: "min-h-9 px-3 py-1.5 lg:min-h-10 lg:px-4 lg:py-2",
        sm: "h-9 px-4",
        lg: "h-11 px-7",
        icon: "h-10 w-10",
        "icon-sm": "h-9 w-9 shrink-0"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
