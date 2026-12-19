"use client";

import { Shell } from "@/components/shell";
import { formatWhen } from "@/lib/dates";
import { usePlanner } from "@/lib/store";

export default function FilteredPage() {
  const data = usePlanner();
  return (
    <Shell>
      <h1 className="font-serif text-4xl">Filtered</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Mail set aside because it was for another grade, or it had no homework, date, or action.
      </p>
      {data.discards.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nothing has been filtered yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {data.discards.map((row) => (
            <li key={row.id} className="rounded-2xl border border-line bg-card p-4">
              <p className="text-xs text-muted">{formatWhen(row.createdAt)}</p>
              <h2 className="mt-1 font-serif text-xl">{row.subject}</h2>
              {row.from ? <p className="mt-1 truncate text-sm text-muted">{row.from}</p> : null}
              <p className="mt-2 text-sm leading-6">{row.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
