<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";
  import { cva, type VariantProps } from "class-variance-authority";
  import { cn } from "@/lib/utils";

  const inputVariants = cva(
    "ui-field focus-ring flex w-full rounded-md border border-input bg-card text-sm font-sans file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-foreground-subtle aria-invalid:border-destructive aria-invalid:ring-destructive disabled:cursor-not-allowed disabled:opacity-50",
    {
      variants: {
        size: {
          default: "h-10 px-3 py-2",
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
