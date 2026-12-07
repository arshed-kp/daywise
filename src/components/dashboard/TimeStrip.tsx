"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

export function TimeStrip({ nextLabel }: { nextLabel: string | null }) {
  const [now, setNow] = useState<Date>(new Date());
  const reduced = useReducedMotion();

  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      setNow(new Date());
      if (id) clearInterval(id);
      id = setInterval(() => setNow(new Date()), 60000);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (id) clearInterval(id);
        id = null;
      } else {
        start();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (id) clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const seconds = now.getSeconds();
  const minutes = now.getMinutes();
  const hours = now.getHours() % 12;
  const hourAngle = hours * 30 + minutes * 0.5;
  const minuteAngle = minutes * 6 + seconds * 0.1;
  const secondAngle = seconds * 6;

  const pct = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
  const isNight = now.getHours() >= 18 || now.getHours() < 6;
  const period =
    now.getHours() < 12 ? "Morning" : now.getHours() < 17 ? "Afternoon" : now.getHours() < 21 ? "Evening" : "Night";
  const day = now.toLocaleDateString([], { weekday: "long" });
  const digital = `${((now.getHours() + 11) % 12) + 1}:${pad(minutes)} ${now.getHours() < 12 ? "AM" : "PM"}`;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-yellow-100 bg-gradient-to-br from-yellow-50 via-card to-blue-50 p-4 shadow-soft">
      {!reduced ? (
        <>
          <span
            className="dw-cloud pointer-events-none absolute left-0 top-6 h-8 w-24 rounded-full bg-white/50 blur-md"
            style={{ animationDuration: "36s" }}
          />
          <span
            className="dw-cloud pointer-events-none absolute left-0 bottom-4 h-6 w-16 rounded-full bg-white/40 blur-md"
            style={{ animationDuration: "52s", animationDelay: "4s" }}
          />
        </>
      ) : null}

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 100 100" className="h-20 w-20 shrink-0">
            <circle cx="50" cy="50" r="48" fill="#ffffff" stroke="#e5e7eb" strokeWidth="2" />
            <line
              x1="50"
              y1="50"
              x2="50"
              y2="20"
              stroke="#1f2937"
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${hourAngle} 50 50)`}
            />
            <line
              x1="50"
              y1="50"
              x2="50"
              y2="14"
              stroke="#1f2937"
              strokeWidth="2.5"
              strokeLinecap="round"
              transform={`rotate(${minuteAngle} 50 50)`}
            />
            <line
              x1="50"
              y1="54"
              x2="50"
              y2="12"
              stroke="#ef4444"
              strokeWidth="1.5"
              strokeLinecap="round"
              transform={`rotate(${secondAngle} 50 50)`}
            />
            <circle cx="50" cy="50" r="3" fill="#1f2937" />
          </svg>

          <div>
            <p className="text-lg font-semibold text-navy-950">{digital}</p>
            <p className="text-xs text-muted-foreground">
              {period}, {day}
            </p>
            {nextLabel ? (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" />
                Next: {nextLabel}
              </span>
            ) : null}
          </div>
        </div>

        <div className="w-full sm:w-1/2">
          <div className="relative h-6 w-full overflow-hidden rounded-full">
            <div className="flex h-full w-full">
              <span className="h-full bg-[#1e3a5f]" style={{ width: "25%" }} title="Night" />
              <span className="h-full bg-[#FDF3B0]" style={{ width: "25%" }} title="Morning" />
              <span className="h-full bg-[#7CC4E8]" style={{ width: "25%" }} title="Afternoon" />
              <span className="h-full bg-[#F5B27A]" style={{ width: "25%" }} title="Evening" />
            </div>
            <div
              className="absolute inset-y-0 left-0 bg-white/40"
              style={{ width: `${pct}%` }}
            />
            <div
              className="dw-marker absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pct}%` }}
            >
              <span className="relative flex items-center justify-center">
                {!reduced ? (
                  <span className="dw-sun-rays absolute h-7 w-7 rounded-full border-2 border-dashed border-yellow-500/70" />
                ) : null}
                {isNight ? (
                  <Moon className="h-4 w-4 text-indigo-700" />
                ) : (
                  <Sun className="h-4 w-4 text-yellow-600" />
                )}
              </span>
            </div>
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>12 AM</span>
            <span>6 AM</span>
            <span>12 PM</span>
            <span>6 PM</span>
            <span>12 AM</span>
          </div>
        </div>
      </div>
    </div>
  );
}