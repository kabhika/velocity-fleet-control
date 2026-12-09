import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const badge = cva("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider", {
  variants: {
    tone: {
      red: "bg-signal-red/12 text-signal-red ring-1 ring-signal-red/25",
      amber: "bg-signal-amber/15 text-[#8a5a00] ring-1 ring-signal-amber/35",
      blue: "bg-steel/10 text-steel ring-1 ring-steel/25",
      green: "bg-moss/12 text-moss ring-1 ring-moss/25",
      grey: "bg-ink/5 text-ink-soft ring-1 ring-ink/10",
      ink: "bg-ink text-paper",
      sample: "bg-transparent text-[#7a4fb5] ring-1 ring-dashed ring-[#7a4fb5]/50 border border-dashed border-[#7a4fb5]/50 ring-0",
    },
  },
  defaultVariants: { tone: "grey" },
});
export function Badge({ className, tone, ...p }: React.ComponentProps<"span"> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...p} />;
}
export function SampleTag() {
  return <Badge tone="sample" title="Sample record for the demo, not Velocity data">Sample</Badge>;
}
