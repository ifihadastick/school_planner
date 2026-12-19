"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { currentMonth, daysInMonth, formatDay, monthLabel, shiftMonth, todayISO } from "@/lib/dates";
import { usePlanner } from "@/lib/store";
import { activeItems, pinDates } from "@/lib/view";

function MonthBoard() {
  const params = useSearchParams();
  const requested = params.get("month") ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : currentMonth();
  const today = todayISO();
  const data = usePlanner();
  const items = activeItems(data.items);
  const byDay = new Map<string, { id: string; title: string }[]>();
  for (const item of items) {
    for (const day of pinDates(item)) {
      if (!day.startsWith(month)) continue;
      const list = byDay.get(day) ?? [];
      list.push({ id: item.id, title: item.title });
      byDay.set(day, list);
    }
  }

  return (
    <Shell>
      <h1 className="font-serif text-4xl">Calendar</h1>
      <div className="mt-4 flex items-center justify-between">
        <Link href={`/calendar?month=${shiftMonth(month, -1)}`} className="text-sm font-semibold text-accent">
          Previous
        </Link>
        <p className="font-serif text-2xl">{monthLabel(month)}</p>
        <Link href={`/calendar?month=${shiftMonth(month, 1)}`} className="text-sm font-semibold text-accent">
          Next
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
        {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
          <div key={`${label}-${index}`}>{label}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {daysInMonth(month).map((day, index) => {
          const dayItems = day ? (byDay.get(day) ?? []) : [];
          return (
            <div
              key={day ?? `empty-${index}`}
              className={`min-h-16 rounded-xl border p-1 ${day ? "border-line bg-card" : "border-transparent"} ${
                day === today ? "ring-2 ring-accent" : ""
              }`}
            >
              {day ? <p className="text-xs font-semibold">{Number(day.slice(-2))}</p> : null}
              {dayItems.slice(0, 2).map((item) => (
                <p key={item.id} className="mt-1 truncate text-[10px] leading-tight">
                  {item.title}
                </p>
              ))}
            </div>
          );
        })}
      </div>
      <ul className="mt-6 flex flex-col gap-3">
        {items
          .filter((item) => pinDates(item).some((day) => day.startsWith(month)))
          .map((item) => (
            <li key={item.id} className="rounded-2xl border border-line bg-card p-3">
              <p className="text-xs text-muted">{formatDay(item.eventOn ?? item.dueOn)}</p>
              <p className="font-medium">{item.title}</p>
            </li>
          ))}
      </ul>
    </Shell>
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <Shell>
          <h1 className="font-serif text-4xl">Calendar</h1>
        </Shell>
      }
    >
      <MonthBoard />
    </Suspense>
  );
}
