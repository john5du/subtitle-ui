<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";
  import { cva, type VariantProps } from "class-variance-authority";
  import { cn } from "@/lib/utils";

  const inputVariants = cva(
    "ui-field surface-transition focus-ring-inset flex w-full rounded-lg border border-input bg-card text-sm font-sans text-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-foreground-subtle hover:bg-surface-subtle/40 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-55",
    {
      variants: {
        size: {
          default: "h-9 px-3 py-1.5 lg:h-10 lg:py-2",
          sm: "h-9 px-3 py-1.5"
        }
      },
      defaultVariants: {
        size: "default"
      }
    }
  );

  type Props = Omit<HTMLInputAttributes, "size"> & VariantProps<typeof inputVariants>;

  let { class: className, type = "text", size = "default", ...rest }: Props = $props();
</script>

<input type={type} {...rest} class={cn(inputVariants({ size }), className)} />
