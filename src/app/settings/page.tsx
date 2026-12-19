"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Shell } from "@/components/shell";
import { gmailRedirectUri } from "@/lib/gmail";
import { loadOpenRouterSettings, saveOpenRouterSettings, subscribeOpenRouter } from "@/lib/openrouter-settings";
import { loadGmailSettings, saveGmailSettings, subscribeGmail } from "@/lib/gmail-settings";
import { lock } from "@/lib/lock";
import { importData, updateData, usePlanner, exportData } from "@/lib/store";

const EMPTY_GMAIL = { clientId: "", label: "School", batchSize: 25 };
const EMPTY_OPENROUTER = { apiKey: "", model: "openrouter/free" };

const GRADES = ["K", "1", "2", "3", "4", "5", "6", "7", "8"];

function gradeLabel(grade: string) {
  return grade === "K" ? "Kindergarten" : `Grade ${grade}`;
}

export default function SettingsPage() {
  const data = usePlanner();
  const gmail = useSyncExternalStore(subscribeGmail, loadGmailSettings, () => EMPTY_GMAIL);
  const openrouter = useSyncExternalStore(subscribeOpenRouter, loadOpenRouterSettings, () => EMPTY_OPENROUTER);
  const [notice, setNotice] = useState<string | null>(null);
  const [redirectUri, setRedirectUri] = useState("http://127.0.0.1:3000/");
  const [origin, setOrigin] = useState("http://127.0.0.1:3000");

  useEffect(() => {
    setRedirectUri(gmailRedirectUri());
    setOrigin(window.location.origin);
  }, []);

  return (
    <Shell>
      <h1 className="font-serif text-4xl">Settings</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Names, grades, and planner cards stay in this browser. Export a backup if you want the same list on your phone.
      </p>
      {notice ? <p className="mt-4 text-sm text-accent">{notice}</p> : null}
      <section className="mt-6 rounded-2xl border border-line bg-card p-4">
        <h2 className="font-serif text-2xl">Gmail</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          One free Google client lets this page read the School label. Google calls this Personal mode.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
          <li>
            Open{" "}
            <a className="text-accent underline" href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">
              Google Auth Platform
            </a>{" "}
            and click Get started. Choose audience Personal. Name it School Planner.
          </li>
          <li>
            Create a Web application client. Under Authorized JavaScript origins add {origin}. Under Authorized redirect URIs add{" "}
            {redirectUri}. Keep the local values too if you still open the planner on this Mac. You do not need a client secret.
          </li>
          <li>
            Enable the{" "}
            <a className="text-accent underline" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">
              Gmail API
            </a>
            . Under Data Access add the scope https://www.googleapis.com/auth/gmail.readonly.
          </li>
          <li>Paste the Client ID below. Then use Check mail. Google asks once for read-only access, then returns to this planner.</li>
        </ol>
        <form
          key={`${gmail.clientId}:${gmail.label}`}
          className="mt-4 flex flex-col gap-3"
          action={(formData) => {
            saveGmailSettings({
              clientId: String(formData.get("clientId") ?? ""),
              label: String(formData.get("label") ?? "School"),
              batchSize: gmail.batchSize,
            });
            setNotice("Gmail settings saved.");
          }}
        >
          <label className="text-sm font-semibold" htmlFor="clientId">
            Google Client ID
          </label>
          <input
            id="clientId"
            name="clientId"
            defaultValue={gmail.clientId}
            placeholder="something.apps.googleusercontent.com"
            className="h-11 rounded-xl border border-line bg-paper px-3 text-sm"
          />
          <label className="text-sm font-semibold" htmlFor="label">
            Label to read
          </label>
          <input id="label" name="label" defaultValue={gmail.label} className="h-11 rounded-xl border border-line bg-paper px-3" />
          <button type="submit" className="h-11 rounded-full bg-accent text-sm font-semibold text-on-accent">
            Save Gmail
          </button>
        </form>
      </section>
      <section className="mt-6 rounded-2xl border border-line bg-card p-4">
        <h2 className="font-serif text-2xl">OpenRouter</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Check mail sends each School email to OpenRouter from this browser. The key stays in this browser. Anyone who can open this page on this device can use it.
        </p>
        <form
          key={`${openrouter.apiKey}:${openrouter.model}`}
          className="mt-4 flex flex-col gap-3"
          action={(formData) => {
            saveOpenRouterSettings({
              apiKey: String(formData.get("apiKey") ?? ""),
              model: String(formData.get("model") ?? "openrouter/free"),
            });
            setNotice("OpenRouter settings saved.");
          }}
        >
          <label className="text-sm font-semibold" htmlFor="apiKey">
            OpenRouter API key
          </label>
          <input
            id="apiKey"
            name="apiKey"
            type="password"
            defaultValue={openrouter.apiKey}
            autoComplete="off"
            className="h-11 rounded-xl border border-line bg-paper px-3 text-sm"
          />
          <label className="text-sm font-semibold" htmlFor="model">
            Model
          </label>
          <input id="model" name="model" defaultValue={openrouter.model} className="h-11 rounded-xl border border-line bg-paper px-3 text-sm" />
          <button type="submit" className="h-11 rounded-full bg-accent text-sm font-semibold text-on-accent">
            Save OpenRouter
          </button>
        </form>
      </section>
      <form
        key={data.girls.map((girl) => `${girl.id}:${girl.name}:${girl.grade}:${girl.color}`).join("|")}
        className="mt-6 flex flex-col gap-4"
        action={(formData) => {
          updateData((current) => ({
            ...current,
            girls: current.girls.map((girl) => ({
              ...girl,
              name: String(formData.get(`name-${girl.id}`) ?? girl.name).trim() || girl.name,
              grade: String(formData.get(`grade-${girl.id}`) ?? girl.grade),
              color: String(formData.get(`color-${girl.id}`) ?? girl.color),
            })),
          }));
          setNotice("Saved.");
        }}
      >
        {data.girls.map((girl) => (
          <fieldset key={girl.id} className="rounded-2xl border border-line bg-card p-4">
            <legend className="px-1 text-sm font-semibold">{gradeLabel(girl.grade)}</legend>
            <label className="mt-2 block text-xs font-semibold text-muted" htmlFor={`name-${girl.id}`}>
              Name
            </label>
            <input
              id={`name-${girl.id}`}
              name={`name-${girl.id}`}
              defaultValue={girl.name}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
            <label className="mt-3 block text-xs font-semibold text-muted" htmlFor={`grade-${girl.id}`}>
              Grade
            </label>
            <select
              id={`grade-${girl.id}`}
              name={`grade-${girl.id}`}
              defaultValue={girl.grade}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              {GRADES.map((grade) => (
                <option key={grade} value={grade}>
                  {gradeLabel(grade)}
                </option>
              ))}
            </select>
            <label className="mt-3 block text-xs font-semibold text-muted" htmlFor={`color-${girl.id}`}>
              Color
            </label>
            <input
              id={`color-${girl.id}`}
              name={`color-${girl.id}`}
              type="color"
              defaultValue={girl.color}
              className="mt-1 h-11 w-16 rounded-xl border border-line bg-paper"
            />
          </fieldset>
        ))}
        <button type="submit" className="h-12 rounded-full bg-ink font-semibold text-paper">
          Save
        </button>
      </form>
      <section className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          className="h-11 rounded-full border border-line text-sm font-semibold"
          onClick={() => {
            const blob = new Blob([exportData()], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "school-planner-backup.json";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download backup
        </button>
        <label className="text-sm font-semibold" htmlFor="backup">
          Restore a backup
        </label>
        <input
          id="backup"
          type="file"
          accept="application/json,.json"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              importData(await file.text());
              setNotice("Backup restored.");
            } catch {
              setNotice("That file could not be read.");
            }
          }}
        />
      </section>
      <button
        type="button"
        className="mt-8 text-sm font-semibold text-muted"
        onClick={() => lock()}
      >
        Lock
      </button>
    </Shell>
  );
}
