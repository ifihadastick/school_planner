"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { currentMonth, daysInMonth, formatDay, monthLabel, shiftMonth, todayISO } from "@/lib/dates";
import { usePlanner, type PlannerItem } from "@/lib/store";
import { calendarItems, cardAnchor, pinDates } from "@/lib/view";

function CalendarEntry({ item, compact = false }: { item: PlannerItem; compact?: boolean }) {
  const done = item.status === "done";
  const pendingAction = item.actionRequired && item.status === "open";
  const className = `${compact ? "mt-1 block truncate text-[10px] leading-tight" : "font-medium"} ${
    done ? "text-muted line-through" : pendingAction ? "text-accent underline-offset-2 hover:underline" : ""
  }`;

  if (pendingAction) {
    return (
      <Link href={`/#${cardAnchor(item.id)}`} className={className}>
        {item.title}
      </Link>
    );
  }

  return <span className={className}>{item.title}</span>;
}

function MonthBoard() {
  const params = useSearchParams();
  const requested = params.get("month") ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : currentMonth();
  const today = todayISO();
  const data = usePlanner();
  const items = calendarItems(data.items);
  const byDay = new Map<string, PlannerItem[]>();
  for (const item of items) {
    for (const day of pinDates(item)) {
      if (!day.startsWith(month)) continue;
      const list = byDay.get(day) ?? [];
      list.push(item);
      byDay.set(day, list);
    }
  }
  const monthItems = items
    .filter((item) => pinDates(item).some((day) => day.startsWith(month)))
    .sort((left, right) => (pinDates(left)[0] ?? "").localeCompare(pinDates(right)[0] ?? ""));

  return (
    <Shell>
      <h1 className="font-serif text-4xl">Calendar</h1>
      <div className="mt-4 flex items-center justify-between">
        <Link href={`/calendar/?month=${shiftMonth(month, -1)}`} className="text-sm font-semibold text-accent">
          Previous
        </Link>
        <p className="font-serif text-2xl">{monthLabel(month)}</p>
        <Link href={`/calendar/?month=${shiftMonth(month, 1)}`} className="text-sm font-semibold text-accent">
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
                <CalendarEntry key={item.id} item={item} compact />
              ))}
            </div>
          );
        })}
      </div>
      <ul className="mt-6 flex flex-col gap-3">
        {monthItems.map((item) => (
          <li key={item.id} className="rounded-2xl border border-line bg-card p-3">
            <p className="text-xs text-muted">{formatDay(item.eventOn ?? item.dueOn)}</p>
            <CalendarEntry item={item} />
            {item.actionRequired && item.status === "open" ? (
              <p className="mt-1 text-xs text-muted">Pending action</p>
            ) : null}
            {item.status === "done" ? <p className="mt-1 text-xs text-muted">Done</p> : null}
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
