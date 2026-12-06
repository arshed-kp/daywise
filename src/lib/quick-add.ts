import { addDays, format, nextDay, startOfDay } from "date-fns";

export type QuickAddResult = {
  title: string;
  date: string;
  time: string;
  kind: "event" | "reminder";
};

const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday"
];

export function parseQuickAdd(raw: string): QuickAddResult | null {
  const text = raw.trim();
  if (!text) return null;

  let rest = text;
  let hours: number | null = null;
  let minutes = 0;

  const timeMatch = rest.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (timeMatch) {
    hours = Number(timeMatch[1]) % 12;
    if (timeMatch[3].toLowerCase() === "pm") hours += 12;
    minutes = Number(timeMatch[2] || 0);
    rest = rest.replace(timeMatch[0], " ");
  } else {
    const time24 = rest.match(/\b(\d{1,2}):(\d{2})\b/);
    if (time24) {
      hours = Number(time24[1]);
      minutes = Number(time24[2]);
      rest = rest.replace(time24[0], " ");
    }
  }

  const now = new Date();
  let day = startOfDay(now);

  if (/\btomorrow\b/i.test(rest)) {
    day = startOfDay(addDays(now, 1));
    rest = rest.replace(/\btomorrow\b/i, " ");
  } else if (/\btoday\b/i.test(rest)) {
    rest = rest.replace(/\btoday\b/i, " ");
  } else {
    const lower = rest.toLowerCase();
    const idx = weekdays.findIndex((d) => new RegExp(`\\b${d}\\b`, "i").test(lower));
    if (idx >= 0) {
      const target = nextDay(now, idx as 0 | 1 | 2 | 3 | 4 | 5 | 6);
      day = startOfDay(target);
      rest = rest.replace(new RegExp(`\\b${weekdays[idx]}\\b`, "i"), " ");
    }
  }

  const title = rest.replace(/\s+/g, " ").trim();
  if (!title) return null;

  const withTime = hours !== null ? new Date(day) : day;
  if (hours !== null) withTime.setHours(hours, minutes, 0, 0);

  return {
    title,
    date: format(day, "yyyy-MM-dd"),
    time: hours !== null ? format(withTime, "HH:mm") : "09:00",
    kind: hours !== null ? "event" : "reminder"
  };
}