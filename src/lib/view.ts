import { addDays, todayISO } from "@/lib/dates";
import type { PlannerItem } from "@/lib/store";

export function isSnoozed(item: PlannerItem) {
  return Boolean(item.snoozeUntil && new Date(item.snoozeUntil).getTime() > Date.now());
}

export function pinDates(item: PlannerItem) {
  return [...new Set([item.eventOn, item.dueOn].filter((value): value is string => Boolean(value)))];
}

export function openItems(items: PlannerItem[]) {
  return items.filter((item) => item.status === "open");
}

export function activeItems(items: PlannerItem[]) {
  return openItems(items).filter((item) => !isSnoozed(item));
}

export function calendarItems(items: PlannerItem[]) {
  return items.filter((item) => item.status !== "dismissed" && pinDates(item).length > 0);
}

export function cardAnchor(itemId: string) {
  return `card-${itemId}`;
}

export function weekItems(items: PlannerItem[]) {
  const today = todayISO();
  const end = addDays(today, 6);
  return activeItems(items).filter((item) => pinDates(item).some((day) => day >= today && day <= end));
}
