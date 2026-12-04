export type ParsedPlanItem = {
  time: string;
  title: string;
};

const TIME_RE = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+(.+)$/i;

export function parsePlanInput(raw: string): ParsedPlanItem | null {
  const trimmed = raw.trim();
  const match = trimmed.match(TIME_RE);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const meridiem = match[3]?.toLowerCase();
  const title = match[4].trim();

  if (!title) return null;
  if (minute < 0 || minute > 59) return null;

  if (meridiem === "am") {
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
  } else if (meridiem === "pm") {
    if (hour < 1 || hour > 12) return null;
    if (hour !== 12) hour += 12;
  } else {
    if (hour < 0 || hour > 23) return null;
  }

  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return { time: `${hh}:${mm}`, title };
}

export function formatPlanTime(time: string, format: "12h" | "24h"): string {
  const [h, m] = time.split(":").map(Number);
  if (format === "24h") {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function planDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00`);
}