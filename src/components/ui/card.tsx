import { cn } from "@/lib/utils";
export function Card({ className, ...p }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-line bg-surface shadow-[0_1px_0_rgba(20,22,26,0.04)]", className)} {...p} />;
}
export function CardHeader({ className, ...p }: React.ComponentProps<"div">) {
  return <div className={cn("flex items-start justify-between gap-4 border-b border-line px-5 py-4", className)} {...p} />;
}
export function CardTitle({ className, ...p }: React.ComponentProps<"h2">) {
  return <h2 className={cn("font-display text-[15px] font-semibold uppercase tracking-[0.08em] text-ink", className)} {...p} />;
}
export function CardContent({ className, ...p }: React.ComponentProps<"div">) {
  return <div className={cn("px-5 py-4", className)} {...p} />;
}
