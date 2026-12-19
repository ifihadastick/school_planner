"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { checkLabeledMail, clearPendingGmailCheck, hasPendingGmailCheck, takeGmailRedirect } from "@/lib/gmail";
import { loadGeminiSettings, subscribeGemini } from "@/lib/gemini-settings";
import { loadGmailSettings, subscribeGmail } from "@/lib/gmail-settings";

const EMPTY = { clientId: "", label: "School" };
const EMPTY_GEMINI = { apiKey: "", model: "gemini-4-hydrogen" };

let resumedRedirect = false;

export function CheckMail() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const settings = useSyncExternalStore(subscribeGmail, loadGmailSettings, () => EMPTY);
  const gemini = useSyncExternalStore(subscribeGemini, loadGeminiSettings, () => EMPTY_GEMINI);

  async function check() {
    const current = loadGmailSettings();
    if (!current.clientId) return;
    setPending(true);
    setMessage(null);
    try {
      const result = await checkLabeledMail(current.clientId, current.label, (done, total) => {
        setMessage(`Reading new mail ${done} of ${total}…`);
      });
      const summary = `Read ${result.scanned} labeled emails. Kept ${result.added}, filtered ${result.discarded}.`;
      setMessage(result.skipped ? `${summary} ${result.skipped} were already in the planner.` : summary);
    } catch (error) {
      clearPendingGmailCheck();
      setMessage(error instanceof Error ? error.message : "Could not read Gmail");
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (resumedRedirect || !settings.clientId) return;
    const returned = takeGmailRedirect();
    if (returned?.error) {
      resumedRedirect = true;
      setMessage(returned.error);
      return;
    }
    if (returned?.token) {
      resumedRedirect = true;
      void check();
      return;
    }
    if (hasPendingGmailCheck()) {
      resumedRedirect = true;
      clearPendingGmailCheck();
      setMessage("Google sign-in did not finish. Check mail again.");
    }
  }, [settings.clientId]);

  if (!settings.clientId || !gemini.apiKey) {
    return (
      <Link href="/settings/" className="inline-flex h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">
        {settings.clientId ? "Add Gemini key" : "Connect Gmail"}
      </Link>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void check()}
        disabled={pending}
        className="h-11 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-60"
      >
        {pending ? "Reading mail…" : "Check mail"}
      </button>
      {message ? <p className="max-w-64 text-right text-xs text-muted">{message}</p> : null}
    </div>
  );
}
