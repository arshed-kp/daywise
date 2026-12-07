import type { LucideIcon } from "lucide-react";
import {
  BellRing,
  CalendarDays,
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
  color: string;
  tint: string;
  anim: string;
  blurb: string;
};

// Turn a section back on by removing its path from this list (one line).
export const hiddenNavItems: string[] = ["/investments", "/grow", "/family"];

export const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "View",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        color: "#1D4ED8",
        tint: "#E4ECFF",
        anim: "dw-anim-pulse",
        blurb: "Everything in one look"
      },
      {
        title: "Assistant",
        href: "/assistant",
        icon: Sparkles,
        color: "#7C3AED",
        tint: "#EFE7FD",
        anim: "dw-anim-twinkle",
        blurb: "Ask DAYWISE anything"
      }
    ]
  },
  {
    label: "Your day",
    items: [
      {
        title: "Calendar",
        href: "/calendar",
        icon: CalendarDays,
        color: "#0E7490",
        tint: "#DDF3F8",
        anim: "dw-anim-flip",
        blurb: "Your days and events"
      },
      {
        title: "Reminders",
        href: "/reminders",
        icon: BellRing,
        color: "#B45309",
        tint: "#FDEBD3",
        anim: "dw-anim-ring",
        blurb: "Things not to forget"
      },
      {
        title: "Notes",
        href: "/notes",
        icon: NotebookPen,
        color: "#8A6A00",
        tint: "#FFF3C4",
        anim: "dw-anim-wiggle",
        blurb: "Notes and today's to-do"
      },
      {
        title: "Inbox",
        href: "/inbox",
        icon: Inbox,
        color: "#C62A47",
        tint: "#FDE3E8",
        anim: "dw-anim-bounce",
        blurb: "Items waiting for you"
      }
    ]
  },
  {
    label: "Admin",
    items: [
      {
        title: "Documents",
        href: "/documents",
        icon: FolderLock,
        color: "#BE185D",
        tint: "#FCE7F1",
        anim: "dw-anim-slide",
        blurb: "Files and expiry dates"
      },
      {
        title: "Money",
        href: "/money",
        icon: Wallet,
        color: "#0F7B4F",
        tint: "#DFF3EA",
        anim: "dw-anim-spin",
        blurb: "Income and spending"
      },
      {
        title: "Investments",
        href: "/investments",
        icon: TrendingUp,
        color: "#0F7B4F",
        tint: "#DFF3EA",
        anim: "dw-anim-spin",
        blurb: "Your investments"
      },
      {
        title: "Settings",
        href: "/settings",
        icon: Cog,
        color: "#4B5563",
        tint: "#E9ECF1",
        anim: "dw-anim-turn",
        blurb: "Make it yours"
      }
    ]
  },
  {
    label: "Personal",
    items: [
      {
        title: "GROW",
        href: "/grow",
        icon: Sprout,
        color: "#0F7B4F",
        tint: "#DFF3EA",
        anim: "dw-anim-pulse",
        blurb: "Grow your skills"
      },
      {
        title: "Family",
        href: "/family",
        icon: Users,
        color: "#BE185D",
        tint: "#FCE7F1",
        anim: "dw-anim-slide",
        blurb: "Your family space"
      }
    ]
  }
];

export const mobileNavItems = [
  { title: "Home", href: "/dashboard", icon: LayoutDashboard },
  { title: "Calendar", href: "/calendar", icon: CalendarDays },
  { title: "Money", href: "/money", icon: Wallet }
];

export function isNavHidden(href: string): boolean {
  return hiddenNavItems.includes(href);
}

export function visibleNavItems(): NavItem[] {
  return navSections
    .flatMap((s) => s.items)
    .filter((item) => !isNavHidden(item.href));
}