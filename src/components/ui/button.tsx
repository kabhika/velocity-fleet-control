import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const button = cva("inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel disabled:opacity-50 cursor-pointer", {
  variants: {
    variant: {
      solid: "bg-ink text-paper hover:bg-ink/85",
      outline: "border border-line bg-surface text-ink hover:bg-paper",
      ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink",
    },
    size: { sm: "h-8 px-3 text-xs", md: "h-9 px-4", icon: "h-8 w-8" },
  },
  defaultVariants: { variant: "outline", size: "md" },
});
export function Button({ className, variant, size, asChild, ...p }: React.ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean }) {
  const C = asChild ? Slot.Root : "button";
  return <C className={cn(button({ variant, size }), className)} {...p} />;
}
