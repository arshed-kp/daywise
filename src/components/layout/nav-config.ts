import type { LucideIcon } from "lucide-react";
import {
  BellRing,
  CalendarDays,
  CheckSquare,
  Cog,
  FolderLock,
  Inbox,
  LayoutDashboard,
  NotebookPen,
  Sparkles,
  Sprout,
  TrendingUp,
  Users,
  Wallet
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

export const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "View",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "Assistant", href: "/assistant", icon: Sparkles }
    ]
  },
  {
    label: "Your day",
    items: [
      { title: "Tasks", href: "/tasks", icon: CheckSquare },
      { title: "Calendar", href: "/calendar", icon: CalendarDays },
      { title: "Reminders", href: "/reminders", icon: BellRing },
      { title: "Notes", href: "/notes", icon: NotebookPen },
      { title: "Inbox", href: "/inbox", icon: Inbox }
    ]
  },
  {
    label: "Admin",
    items: [
      { title: "Documents", href: "/documents", icon: FolderLock },
      { title: "Money", href: "/money", icon: Wallet },
      { title: "Investments", href: "/investments", icon: TrendingUp }
    ]
  },
  {
    label: "Personal",
    items: [
      { title: "GROW", href: "/grow", icon: Sprout },
      { title: "Family", href: "/family", icon: Users },
      { title: "Settings", href: "/settings", icon: Cog }
    ]
  }
];

export const mobileNavItems = [
  { title: "Home", href: "/dashboard", icon: LayoutDashboard },
  { title: "Calendar", href: "/calendar", icon: CalendarDays },
  { title: "Money", href: "/money", icon: Wallet }
];
