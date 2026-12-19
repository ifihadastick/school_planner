import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseSchoolEmail as parseWithKey } from "../../src/lib/gemini/parse.ts";
import { DEFAULT_GEMINI_MODEL } from "../../src/lib/gemini/prompt.ts";

export function geminiModel() {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function loadGeminiApiKey() {
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const file = resolve(process.cwd(), "google_ai_studio_api.txt");
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 20 && !entry.includes(" "));
  if (!line) throw new Error("Put the Gemini API key on the first line of google_ai_studio_api.txt.");
  return line;
}

export function parseSchoolEmail(email: string) {
  return parseWithKey(email, loadGeminiApiKey(), geminiModel());
}
