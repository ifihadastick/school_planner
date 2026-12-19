const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1000;

function errorStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const record = error as { status?: number; statusCode?: number; code?: number; message?: string };
  if (record.status === 429 || record.statusCode === 429 || record.code === 429) return 429;
  if (typeof record.message === "string" && (/\b429\b/.test(record.message) || /resource exhausted/i.test(record.message))) {
    return 429;
  }
  return record.status ?? record.statusCode;
}

export function isRateLimitError(error: unknown) {
  return errorStatus(error) === 429;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRateLimitBackoff<T>(run: () => Promise<T>) {
  let waitMs = BASE_DELAY_MS;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isRateLimitError(error) || attempt === MAX_ATTEMPTS) throw error;
      const jitter = Math.floor(Math.random() * 250);
      await delay(waitMs + jitter);
      waitMs *= 2;
    }
  }
  throw new Error("Gemini request was not attempted.");
}
