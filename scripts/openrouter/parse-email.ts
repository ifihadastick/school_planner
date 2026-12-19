import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { completeSchoolEmail, DEFAULT_OPENROUTER_MODEL, parseSchoolEmail as parseWithKey } from "../../src/lib/openrouter/parse.ts";

export function openRouterModel() {
  return process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
}

export function loadOpenRouterApiKey() {
  const fromEnv = process.env.OPENROUTER_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const file = resolve(process.cwd(), "openrouter_api.txt");
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 20 && !entry.includes(" "));
  if (!line) throw new Error("Put the OpenRouter API key on the first line of openrouter_api.txt.");
  return line;
}

export async function completeSampleEmail(email: string) {
  return completeSchoolEmail(email, loadOpenRouterApiKey(), openRouterModel());
}

export function parseSchoolEmail(email: string) {
  return parseWithKey(email, loadOpenRouterApiKey(), openRouterModel());
}
