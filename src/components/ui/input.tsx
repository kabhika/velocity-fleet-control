import { cn } from "@/lib/utils";
export function Input({ className, ...p }: React.ComponentProps<"input">) {
  return <input className={cn("h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-mute focus:outline-2 focus:outline-steel/40", className)} {...p} />;
}
