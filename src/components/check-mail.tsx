"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { checkLabeledMail, clearPendingGmailCheck, hasPendingGmailCheck, takeGmailRedirect } from "@/lib/gmail";
import { loadOpenRouterSettings, subscribeOpenRouter } from "@/lib/openrouter-settings";
import {
  clampBatchSize,
  loadGmailSettings,
  MAX_BATCH_SIZE,
  MIN_BATCH_SIZE,
  saveGmailSettings,
  subscribeGmail,
} from "@/lib/gmail-settings";

const EMPTY = { clientId: "", label: "School", batchSize: 25 };
const EMPTY_OPENROUTER = { apiKey: "", model: "openrouter/free" };

let resumedRedirect = false;

export function CheckMail() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const settings = useSyncExternalStore(subscribeGmail, loadGmailSettings, () => EMPTY);
  const openrouter = useSyncExternalStore(subscribeOpenRouter, loadOpenRouterSettings, () => EMPTY_OPENROUTER);

  async function check() {
    const current = loadGmailSettings();
    if (!current.clientId) return;
    setPending(true);
    setMessage(null);
    try {
      const result = await checkLabeledMail(current.clientId, current.label, (done, total) => {
        setMessage(`Reading new mail ${done} of ${total}…`);
      });
      if (result.scanned === 0) {
        setMessage(result.skipped ? "No new labeled emails. The ones in the last 21 days are already in the planner." : "No labeled emails from the last 21 days.");
        return;
      }
      const summary = `Read ${result.scanned} new labeled emails. Kept ${result.added}, filtered ${result.discarded}.`;
      const skipped = result.skipped ? ` ${result.skipped} were already in the planner.` : "";
      const more = result.more ? " Check mail again for more." : "";
      setMessage(`${summary}${skipped}${more}`);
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

  function setBatchSize(next: number) {
    saveGmailSettings({ ...loadGmailSettings(), batchSize: clampBatchSize(next) });
  }

  if (!settings.clientId || !openrouter.apiKey) {
    return (
      <Link href="/settings/" className="inline-flex h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">
        {settings.clientId ? "Add OpenRouter key" : "Connect Gmail"}
      </Link>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap text-xs text-muted">Emails</span>
        <button
          type="button"
          aria-label="Read fewer emails at a time"
          disabled={pending || settings.batchSize <= MIN_BATCH_SIZE}
          onClick={() => setBatchSize(settings.batchSize - 1)}
          className="h-11 w-11 rounded-full border border-line text-lg font-semibold disabled:opacity-40"
        >
          −
        </button>
        <span className="min-w-6 text-center text-sm font-semibold" aria-live="polite">
          {settings.batchSize}
        </span>
        <button
          type="button"
          aria-label="Read more emails at a time"
          disabled={pending || settings.batchSize >= MAX_BATCH_SIZE}
          onClick={() => setBatchSize(settings.batchSize + 1)}
          className="h-11 w-11 rounded-full border border-line text-lg font-semibold disabled:opacity-40"
        >
          +
        </button>
      </div>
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
