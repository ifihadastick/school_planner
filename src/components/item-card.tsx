"use client";

import { formatDay, todayISO } from "@/lib/dates";
import { updateData, type Girl, type PlannerItem } from "@/lib/store";
import { cardAnchor } from "@/lib/view";

const SECTION_LABEL: Record<string, string> = {
  homework: "Homework",
  project: "Project",
  event: "Event",
  deadline: "Deadline",
  remember: "Remember",
};

export function ItemCard({ item, girls }: { item: PlannerItem; girls: Girl[] }) {
  const today = todayISO();
  const when = item.eventOn ?? item.dueOn;
  const overdue = Boolean(item.dueOn && item.dueOn < today);
  const matched = girls.filter((girl) => item.grades.includes(girl.grade as "7" | "4" | "K"));
  const chips =
    matched.length > 0
      ? matched
      : [{ id: item.scope, name: item.scope === "school" ? "Whole school" : "All three", grade: "", color: "#5c5346", sortOrder: 0 }];

  function setStatus(status: "done" | "dismissed" | "open") {
    updateData((data) => ({
      ...data,
      items: data.items.map((row) => (row.id === item.id ? { ...row, status, snoozeUntil: null } : row)),
    }));
  }

  function snooze() {
    const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    updateData((data) => ({
      ...data,
      items: data.items.map((row) => (row.id === item.id ? { ...row, status: "open", snoozeUntil: until } : row)),
    }));
  }

  return (
    <article id={cardAnchor(item.id)} className="scroll-mt-6 rounded-2xl border border-line bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
          {SECTION_LABEL[item.section] ?? "Note"}
        </span>
        {overdue ? <span className="text-xs font-semibold text-overdue">Overdue</span> : null}
        {when ? <span className="text-xs text-muted">{formatDay(when)}</span> : null}
      </div>
      <h3 className="mt-1 font-serif text-xl leading-snug">{item.title}</h3>
      {item.actionText ? <p className="mt-2 text-sm font-medium">{item.actionText}</p> : null}
      {item.reason && item.reason !== item.actionText ? (
        <p className="mt-2 text-sm leading-6 text-muted">{item.reason}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((girl) => (
          <span
            key={girl.id}
            className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
            style={{ backgroundColor: girl.color }}
          >
            {girl.name}
          </span>
        ))}
      </div>
      {item.gmailId ? (
        <a
          href={`https://mail.google.com/mail/u/0/#inbox/${item.gmailId}`}
          className="mt-3 block truncate text-sm text-accent underline-offset-2 hover:underline"
        >
          {item.sourceSubject}
        </a>
      ) : item.sourceSubject ? (
        <p className="mt-3 truncate text-sm text-muted">{item.sourceSubject}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setStatus("done")} className="h-10 rounded-full bg-ink px-3 text-sm font-semibold text-paper">
          Done
        </button>
        <button type="button" onClick={snooze} className="h-10 rounded-full border border-line px-3 text-sm font-semibold">
          Snooze 1 day
        </button>
        <button type="button" onClick={() => setStatus("dismissed")} className="h-10 rounded-full px-3 text-sm font-semibold text-muted">
          Dismiss
        </button>
      </div>
    </article>
  );
}
