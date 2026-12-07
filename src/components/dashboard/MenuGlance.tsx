import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { visibleNavItems } from "@/components/layout/nav-config";

export function MenuGlance() {
  const items = visibleNavItems();
  return (
    <Card className="shadow-soft">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Your menu at a glance</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition-all duration-200 hover:-translate-y-[3px] hover:shadow-md"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: item.tint }}
                >
                  <Icon className="h-4 w-4 dw-anim" style={{ color: item.color }} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-navy-950">{item.title}</span>
                  <span className="block truncate text-[10px] text-muted-foreground">{item.blurb}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}