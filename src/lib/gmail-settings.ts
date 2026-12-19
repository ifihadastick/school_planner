const KEY = "school-planner-gmail";
const EVENT = "school-planner-gmail";
const EMPTY = { clientId: "", label: "School" };

export type GmailSettings = {
  clientId: string;
  label: string;
};

let cachedRaw = "";
let cachedSettings: GmailSettings = EMPTY;

export function loadGmailSettings(): GmailSettings {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY) ?? "";
  if (raw === cachedRaw) return cachedSettings;
  cachedRaw = raw;
  try {
    const parsed = JSON.parse(raw) as GmailSettings;
    cachedSettings = {
      clientId: parsed.clientId?.trim() ?? "",
      label: parsed.label?.trim() || "School",
    };
  } catch {
    cachedSettings = EMPTY;
  }
  return cachedSettings;
}

export function saveGmailSettings(settings: GmailSettings) {
  const next = { clientId: settings.clientId.trim(), label: settings.label.trim() || "School" };
  window.localStorage.setItem(KEY, JSON.stringify(next));
  cachedRaw = "";
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeGmail(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
