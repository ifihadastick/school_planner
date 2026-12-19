const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;

export class OpenRouterHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "OpenRouterHttpError";
    this.status = status;
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableStatus(status: number) {
  return status === 429 || status >= 500;
}

export async function withOpenRouterRetry<T>(run: () => Promise<T>) {
  let waitMs = BASE_DELAY_MS;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const status = error instanceof OpenRouterHttpError ? error.status : undefined;
      if (!status || !isRetryableStatus(status) || attempt === MAX_RETRIES) throw error;
      const jitter = Math.floor(Math.random() * 200);
      await delay(waitMs + jitter);
      waitMs *= 2;
    }
  }
  throw new Error("OpenRouter request was not attempted.");
}
