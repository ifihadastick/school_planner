"use client";

import { useSyncExternalStore, useState } from "react";
import { createPassphrase, lockSnapshot, subscribeLock, unlock } from "@/lib/lock";

export function Gate({ children }: { children: React.ReactNode }) {
  const snapshot = useSyncExternalStore(subscribeLock, lockSnapshot, () => "pending");
  const [error, setError] = useState(false);

  if (snapshot === "pending") {
    return <main className="px-4 py-16 text-muted">Opening…</main>;
  }
  if (snapshot.endsWith(":open")) return children;

  const existing = snapshot.startsWith("yes");

  async function submit(formData: FormData) {
    const passphrase = String(formData.get("passphrase") ?? "");
    if (passphrase.length < 4) {
      setError(true);
      return;
    }
    if (existing) {
      setError(!(await unlock(passphrase)));
      return;
    }
    await createPassphrase(passphrase);
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col justify-center px-4 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-accent">School Planner</p>
      <h1 className="mt-2 font-serif text-4xl">What needs you</h1>
      <p className="mt-3 text-base leading-7 text-muted">
        {existing
          ? "This passphrase stays in this browser. It is not sent anywhere."
          : "Choose a passphrase for this browser. It never leaves this device."}
      </p>
      <form action={submit} className="mt-8 flex flex-col gap-3">
        <label className="text-sm font-semibold" htmlFor="passphrase">
          Passphrase
        </label>
        <input
          id="passphrase"
          name="passphrase"
          type="password"
          autoComplete={existing ? "current-password" : "new-password"}
          required
          minLength={4}
          className="h-12 rounded-2xl border border-line bg-card px-4 text-base outline-none focus:border-accent"
        />
        {error ? (
          <p className="text-sm text-overdue">
            {existing ? "That passphrase does not match." : "Use at least 4 characters."}
          </p>
        ) : null}
        <button type="submit" className="mt-2 h-12 rounded-full bg-accent text-base font-semibold text-on-accent">
          {existing ? "Open planner" : "Save and open"}
        </button>
      </form>
    </main>
  );
}
