"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { planDateTime } from "@/lib/plan-time";

const STORAGE_KEY = "daywise_plan_alerts";

type PlanItemLike = {
  id: string;
  date: string;
  time: string;
  title: string;
  done: boolean;
};

type AlertKey = string;

function loadSent(): Set<AlertKey> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSent(set: Set<AlertKey>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

function notify(title: string, body: string, tag: string) {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, { body, icon: "/favicon.svg", tag });
    } catch {
      // ignore
    }
  }
  toast(title, { description: body, duration: 10000, action: { label: "Done", onClick: () => {} } });
}

export function usePlanNotifications(items: PlanItemLike[], enabled: boolean) {
  const sentRef = useRef<Set<AlertKey>>(new Set());
  const itemsRef = useRef<PlanItemLike[]>(items);
  itemsRef.current = items;

  const check = useCallback(() => {
    if (!enabled) return;
    const now = Date.now();
    const sent = sentRef.current;

    for (const item of itemsRef.current) {
      if (item.done) continue;
      const target = planDateTime(item.date, item.time).getTime();
      const before = target - 10 * 60 * 1000;

      const beforeKey = `${item.id}:before`;
      const atKey = `${item.id}:at`;

      if (now >= before && now < target && !sent.has(beforeKey)) {
        sent.add(beforeKey);
        saveSent(sent);
        notify(`${item.title} in 10 minutes`, `Scheduled for ${item.time}`, beforeKey);
      }

      if (now >= target && now - target <= 60 * 1000 && !sent.has(atKey)) {
        sent.add(atKey);
        saveSent(sent);
        notify(`${item.title} now`, `Scheduled for ${item.time}`, atKey);
      }
    }
  }, [enabled]);

  useEffect(() => {
    sentRef.current = loadSent();
    check();
    const id = setInterval(check, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  return { check };
}