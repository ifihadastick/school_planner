const KEY = "school-planner-gmail";
const EVENT = "school-planner-gmail";
export const DEFAULT_BATCH_SIZE = 25;
export const MIN_BATCH_SIZE = 1;
export const MAX_BATCH_SIZE = 50;
const EMPTY = { clientId: "", label: "School", batchSize: DEFAULT_BATCH_SIZE };

export type GmailSettings = {
  clientId: string;
  label: string;
  batchSize: number;
};

let cachedRaw = "";
let cachedSettings: GmailSettings = EMPTY;

export function clampBatchSize(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_BATCH_SIZE;
  return Math.min(MAX_BATCH_SIZE, Math.max(MIN_BATCH_SIZE, Math.round(parsed)));
}

export function loadGmailSettings(): GmailSettings {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY) ?? "";
  if (raw === cachedRaw) return cachedSettings;
  cachedRaw = raw;
  try {
    const parsed = JSON.parse(raw) as Partial<GmailSettings>;
    cachedSettings = {
      clientId: parsed.clientId?.trim() ?? "",
      label: parsed.label?.trim() || "School",
      batchSize: clampBatchSize(parsed.batchSize ?? DEFAULT_BATCH_SIZE),
    };
  } catch {
    cachedSettings = EMPTY;
  }
  return cachedSettings;
}

export function saveGmailSettings(settings: GmailSettings) {
  const next = {
    clientId: settings.clientId.trim(),
    label: settings.label.trim() || "School",
    batchSize: clampBatchSize(settings.batchSize),
  };
  window.localStorage.setItem(KEY, JSON.stringify(next));
  cachedRaw = "";
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeGmail(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
