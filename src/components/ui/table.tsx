import { cn } from "@/lib/utils";
export function Table({ className, ...p }: React.ComponentProps<"table">) {
  return <div className="w-full overflow-x-auto"><table className={cn("w-full text-sm", className)} {...p} /></div>;
}
export function THead(p: React.ComponentProps<"thead">) { return <thead {...p} />; }
export function TBody(p: React.ComponentProps<"tbody">) { return <tbody className="divide-y divide-line" {...p} />; }
export function TR({ className, ...p }: React.ComponentProps<"tr">) { return <tr className={cn("transition-colors", className)} {...p} />; }
export function TH({ className, ...p }: React.ComponentProps<"th">) {
  return <th className={cn("border-b border-line bg-paper/60 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute", className)} {...p} />;
}
export function TD({ className, ...p }: React.ComponentProps<"td">) { return <td className={cn("px-4 py-3 align-middle", className)} {...p} />; }
