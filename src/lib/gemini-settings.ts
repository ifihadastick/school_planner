import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini/prompt";

const KEY = "school-planner-gemini";
const EVENT = "school-planner-gemini";
const EMPTY = { apiKey: "", model: DEFAULT_GEMINI_MODEL };

export type GeminiSettings = {
  apiKey: string;
  model: string;
};

let cachedRaw = "";
let cachedSettings: GeminiSettings = EMPTY;

export function loadGeminiSettings(): GeminiSettings {
  if (typeof window === "undefined") return EMPTY;
  const raw = window.localStorage.getItem(KEY) ?? "";
  if (raw === cachedRaw) return cachedSettings;
  cachedRaw = raw;
  try {
    const parsed = JSON.parse(raw) as GeminiSettings;
    cachedSettings = {
      apiKey: parsed.apiKey?.trim() ?? "",
      model: parsed.model?.trim() || DEFAULT_GEMINI_MODEL,
    };
  } catch {
    cachedSettings = EMPTY;
  }
  return cachedSettings;
}

export function saveGeminiSettings(settings: GeminiSettings) {
  const next = {
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim() || DEFAULT_GEMINI_MODEL,
  };
  window.localStorage.setItem(KEY, JSON.stringify(next));
  cachedRaw = "";
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeGemini(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
