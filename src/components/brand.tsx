import Link from "next/link";
import { cn } from "@/lib/utils";

export function Brand({
  href = "/",
  compact = false,
  className
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground shadow-sm">
        <span className="absolute left-1.5 top-1.5 h-3 w-3 rounded-full bg-sky-300" />
        <span className="absolute bottom-1.5 right-1.5 h-4 w-4 rounded-md border-2 border-white/80" />
      </span>
      {!compact ? (
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold leading-none tracking-[0.12em] text-navy-950">
            DAYWISE
          </span>
          <span className="mt-1 text-[10px] leading-none text-muted-foreground">
            Less effort. More life.
          </span>
        </span>
      ) : null}
    </Link>
  );
}
