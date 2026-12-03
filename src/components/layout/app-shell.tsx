"use client";

import { format } from "date-fns";
import { useState, Suspense, lazy } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  Search,
  Sparkles
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { SidebarNav } from "@/components/layout/sidebar";
import { mobileNavItems } from "@/components/layout/nav-config";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn, getInitials } from "@/lib/utils";

const UniversalAddDialog = lazy(() =>
  import("@/components/layout/universal-add").then((mod) => ({
    default: mod.UniversalAddDialog
  }))
);

function UniversalAddDialogWrapper({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Suspense fallback={null}>
      <UniversalAddDialog open={open} onOpenChange={onOpenChange} />
    </Suspense>
  );
}

type ShellUser = {
  name: string;
  email: string;
};

export function AppShell({
  user,
  pendingInbox,
  children
}: {
  user: ShellUser;
  pendingInbox: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [addOpen, setAddOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const todayLabel = format(new Date(), "EEEE, d MMMM yyyy");
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r bg-card px-4 py-5 lg:flex">
        <SidebarNav pendingInbox={pendingInbox} onAdd={() => setAddOpen(true)} />
      </aside>

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1480px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 lg:hidden">
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Open menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
                <SheetContent>
                  <SheetHeader className="sr-only">
                    <SheetTitle>DAYWISE navigation</SheetTitle>
                  </SheetHeader>
                  <SidebarNav
                    pendingInbox={pendingInbox}
                    onAdd={() => {
                      setMenuOpen(false);
                      setAddOpen(true);
                    }}
                    onNavigate={() => setMenuOpen(false)}
                  />
                </SheetContent>
              </Sheet>
            </div>

            <div className="hidden min-w-0 lg:block">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Today
              </p>
              <p className="truncate text-sm font-semibold text-navy-950">{todayLabel}</p>
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/assistant"
                className={cn(
                  "hidden items-center gap-2 rounded-xl border bg-card px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:flex",
                  pathname.startsWith("/assistant") && "border-blue-200 text-primary"
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask DAYWISE
              </Link>

              <Button
                variant="outline"
                size="sm"
                className="hidden gap-2 sm:inline-flex"
                onClick={() => setAddOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Add
              </Button>

              <Link
                href="/inbox"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Inbox"
              >
                <Bell className="h-5 w-5" />
                {pendingInbox > 0 ? (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-500 ring-2 ring-background" />
                ) : null}
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-xl p-1 pr-1.5 transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-100 text-xs font-semibold text-navy-800">
                      {getInitials(user.name)}
                    </span>
                    <span className="hidden max-w-[120px] truncate text-sm font-medium sm:block">
                      {user.name.split(" ")[0]}
                    </span>
                    <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel className="font-normal">
                    <p className="font-medium text-navy-950">{user.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/inbox">
                      <Bell className="h-4 w-4" />
                      Review inbox
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/documents">
                      <Search className="h-4 w-4" />
                      Find a document
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <form action={logoutAction}>
                    <DropdownMenuItem asChild>
                      <button type="submit" className="w-full text-rose-600">
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </DropdownMenuItem>
                  </form>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main>{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid h-16 grid-cols-5 items-center">
          {mobileNavItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.title}
              </Link>
            );
          })}

          <div className="flex items-center justify-center">
            <Button
              size="icon"
              className="h-12 w-12 -translate-y-3 rounded-2xl shadow-lg"
              onClick={() => setAddOpen(true)}
              aria-label="Quick add"
            >
              <Plus className="h-5 w-5" />
            </Button>
          </div>

          {mobileNavItems.slice(2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.title}
              </Link>
            );
          })}

          <button
            onClick={() => setMenuOpen(true)}
            className="flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>

      <UniversalAddDialogWrapper open={addOpen} onOpenChange={setAddOpen} />

      {/* Floating Add Button */}
      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow hover:bg-primary-hover transition-all duration-200 hover:scale-105 lg:hidden"
        aria-label="Quick add"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
