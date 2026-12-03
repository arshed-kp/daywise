import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  endOfDay,
  endOfMonth,
  format,
  isToday,
  isTomorrow,
  isYesterday,
  startOfDay,
  startOfMonth,
  subMonths
} from "date-fns";

export function todayRange() {
  const now = new Date();
  return { start: startOfDay(now), end: endOfDay(now) };
}

export function monthRange(date = new Date()) {
  return { start: startOfMonth(date), end: endOfMonth(date) };
}

export function monthKey(date = new Date()) {
  return format(date, "yyyy-MM");
}

export function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return format(new Date(year, month - 1, 1), "MMMM yyyy");
}

export function lastNMonthKeys(count: number, from = new Date()) {
  return Array.from({ length: count }, (_, index) =>
    monthKey(subMonths(from, count - 1 - index))
  );
}

export function formatDate(date: Date | string, pattern = "d MMM yyyy") {
  return format(new Date(date), pattern);
}

export function formatDateTime(date: Date | string) {
  return format(new Date(date), "d MMM yyyy, h:mm a");
}

export function formatTime(date: Date | string) {
  return format(new Date(date), "h:mm a");
}

export function friendlyDay(date: Date | string) {
  const value = new Date(date);
  if (isToday(value)) return "Today";
  if (isTomorrow(value)) return "Tomorrow";
  if (isYesterday(value)) return "Yesterday";
  return format(value, "EEE, d MMM");
}

export function toDateInputValue(date: Date | string | null | undefined) {
  if (!date) return "";
  return format(new Date(date), "yyyy-MM-dd");
}

export function toDateTimeLocalValue(date: Date | string | null | undefined) {
  if (!date) return "";
  return format(new Date(date), "yyyy-MM-dd'T'HH:mm");
}

export function parseDateValue(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  return new Date(value);
}

export function nextOccurrence(date: Date, repeat: string) {
  switch (repeat) {
    case "daily":
      return addDays(date, 1);
    case "weekly":
      return addWeeks(date, 1);
    case "monthly":
      return addMonths(date, 1);
    case "yearly":
      return addYears(date, 1);
    default:
      return null;
  }
}

export function upcomingWindow(days: number) {
  return { start: new Date(), end: endOfDay(addDays(new Date(), days)) };
}

export { format, startOfDay, endOfDay, startOfMonth, endOfMonth, addDays };

export function relativeTime(date: Date | string) {
  const value = new Date(date);
  const now = new Date();
  const diffMs = value.getTime() - now.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (Math.abs(diffMs) < 1000 * 60) return "just now";
  if (Math.abs(diffMinutes) < 60) return diffMinutes > 0 ? `in ${diffMinutes}m` : `${Math.abs(diffMinutes)}m ago`;
  if (Math.abs(diffHours) < 24) return diffHours > 0 ? `in ${diffHours}h` : `${Math.abs(diffHours)}h ago`;
  if (Math.abs(diffDays) < 7) return diffDays > 0 ? `in ${diffDays}d` : `${Math.abs(diffDays)}d ago`;
  if (Math.abs(diffDays) < 30) {
    const weeks = Math.floor(Math.abs(diffDays) / 7);
    return diffDays > 0 ? `in ${weeks}w` : `${weeks}w ago`;
  }
  if (Math.abs(diffDays) < 365) {
    const months = Math.floor(Math.abs(diffDays) / 30);
    return diffDays > 0 ? `in ${months}mo` : `${months}mo ago`;
  }
  const years = Math.floor(Math.abs(diffDays) / 365);
  return diffDays > 0 ? `in ${years}y` : `${years}y ago`;
}
