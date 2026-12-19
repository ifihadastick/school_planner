import { DEFAULT_OPENROUTER_MODEL } from "@/lib/openrouter/parse";

const KEY = "school-planner-openrouter";
const EVENT = "school-planner-openrouter";
const EMPTY = { apiKey: "", model: DEFAULT_OPENROUTER_MODEL };

export type OpenRouterSettings = {
  apiKey: string;
  model: string;
};

let cachedRaw = "";
let cachedSettings: OpenRouterSettings = EMPTY;

export function loadOpenRouterSettings(): OpenRouterSettings {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY) ?? "";
  if (raw === cachedRaw) return cachedSettings;
  cachedRaw = raw;
  try {
    const parsed = JSON.parse(raw) as OpenRouterSettings;
    cachedSettings = {
      apiKey: parsed.apiKey?.trim() ?? "",
      model: parsed.model?.trim() || DEFAULT_OPENROUTER_MODEL,
    };
  } catch {
    cachedSettings = EMPTY;
  }
  return cachedSettings;
}

export function saveOpenRouterSettings(settings: OpenRouterSettings) {
  const next = {
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim() || DEFAULT_OPENROUTER_MODEL,
  };
  window.localStorage.setItem(KEY, JSON.stringify(next));
  cachedRaw = "";
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeOpenRouter(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
