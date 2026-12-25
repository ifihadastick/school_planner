"use client";

import { useEffect } from "react";
import { CheckMail } from "@/components/check-mail";
import { ItemCard } from "@/components/item-card";
import { Shell } from "@/components/shell";
import { formatDay, weekdayName } from "@/lib/dates";
import { usePlanner, type PlannerItem } from "@/lib/store";
import { activeItems, isSnoozed, weekItems } from "@/lib/view";

const SECTIONS = [
  ["homework", "Homework"],
  ["project", "Projects"],
  ["event", "Events"],
  ["deadline", "Deadlines"],
  ["remember", "Remember"],
] as const;

function CardList({ items, girls }: { items: PlannerItem[]; girls: ReturnType<typeof usePlanner>["girls"] }) {
  return (
    <div className="mt-3 flex flex-col gap-3">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} girls={girls} />
      ))}
    </div>
  );
}

export default function HomePage() {
  const data = usePlanner();
  const active = activeItems(data.items);
  const needsYou = active.filter((item) => item.actionRequired);
  const sections = {
    homework: active.filter((item) => item.section === "homework" && !item.actionRequired),
    project: active.filter((item) => item.section === "project" && !item.actionRequired),
    event: active.filter((item) => item.section === "event" && !item.actionRequired),
    deadline: active.filter((item) => item.section === "deadline" && !item.actionRequired),
    remember: active.filter((item) => item.section === "remember" && !item.actionRequired),
  };
  const quiet = needsYou.length === 0 && SECTIONS.every(([key]) => sections[key].length === 0);
  const snoozed = data.items.filter((item) => item.status === "open" && isSnoozed(item));

  useEffect(() => {
    const anchor = window.location.hash.replace(/^#/, "");
    if (!anchor.startsWith("card-")) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data.items]);

  return (
    <Shell>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-muted">{weekdayName()}</p>
          <h1 className="font-serif text-4xl">School Planner</h1>
        </div>
        <CheckMail />
      </header>
      <p className="mt-4 text-sm leading-6 text-muted">
        Check mail reads new School emails from the last 21 days, a few at a time. OpenRouter in this browser sorts grade 7, grade 4, and kindergarten.
      </p>
      <section className="mt-8">
        <h2 className="font-serif text-2xl">Needs you</h2>
        {needsYou.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing is waiting on you.</p>
        ) : (
          <CardList items={needsYou} girls={data.girls} />
        )}
      </section>
      <section className="mt-8">
        <h2 className="font-serif text-2xl">This week</h2>
        {weekItems(data.items).length === 0 ? (
          <p className="mt-2 text-sm text-muted">No dated items in the next seven days.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {weekItems(data.items).map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{item.title}</span>
                <span className="shrink-0 text-muted">{formatDay(item.eventOn ?? item.dueOn)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {SECTIONS.map(([key, label]) =>
        sections[key].length === 0 ? null : (
          <section key={key} className="mt-8">
            <h2 className="font-serif text-2xl">{label}</h2>
            <CardList items={sections[key]} girls={data.girls} />
          </section>
        ),
      )}
      {quiet ? (
        <p className="mt-8 text-sm leading-6 text-muted">
          Mail for other grades is filed under Filtered. Closures and notes with no grade stay here as whole school.
        </p>
      ) : null}
      {snoozed.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-serif text-2xl">Snoozed</h2>
          <CardList items={snoozed} girls={data.girls} />
        </section>
      ) : null}
    </Shell>
  );
}
