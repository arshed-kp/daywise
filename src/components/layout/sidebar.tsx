import Link from "next/link";
import { usePathname } from "next/navigation";
import { LockKeyhole, Plus, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { navSections } from "@/components/layout/nav-config";

export function SidebarNav({
  pendingInbox,
  onAdd,
  onNavigate
}: {
  pendingInbox: number;
  onAdd?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-center justify-between px-1">
        <Brand href="/dashboard" />
      </div>

      {onAdd ? (
        <Button
          className="mb-5 w-full justify-center gap-2 rounded-full bg-primary text-primary-foreground shadow-glow hover:bg-primary-hover font-semibold"
          onClick={onAdd}
        >
          <Plus className="h-4 w-4" />
          Universal add
        </Button>
      ) : null}

      <div className="no-scrollbar flex-1 overflow-y-auto pb-4 space-y-6">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {section.label}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      active
                        ? "bg-primary text-primary-foreground shadow-glow"
                        : "text-slate-600 hover:bg-muted hover:text-navy-950 dark:text-slate-400 dark:hover:text-slate-200"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        active
                          ? "text-primary-foreground"
                          : "text-slate-400 group-hover:text-navy-800 dark:group-hover:text-slate-200"
                      )}
                    />
                    <span className="flex-1">{item.title}</span>
                    {item.href === "/inbox" && pendingInbox > 0 ? (
                      <span
                        className={cn(
                          "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        )}
                      >
                        {pendingInbox > 99 ? "99+" : pendingInbox}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-900/30 dark:bg-blue-900/10">
        <div className="flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-blue-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          Private workspace
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Your files and personal records stay in your own DAYWISE database.
        </p>
        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-500">
          <LockKeyhole className="h-3 w-3" />
          Private workspace
        </div>
      </div>
    </div>
  );
}