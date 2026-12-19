import { SCHOOL_MAIL_PROMPT } from "../gemini/prompt.ts";
import { parsedEmailSchema, type ParsedEmail } from "../gemini/schema.ts";
import type { DraftItem, Grade, Section } from "../grades.ts";
import { OpenRouterHttpError, withOpenRouterRetry } from "./retry.ts";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const DEFAULT_OPENROUTER_MODEL = "openrouter/free";

type ChatCompletion = {
  choices?: { message?: { content?: string | null } }[];
  error?: { message?: string };
};

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced?.[1] ?? trimmed).trim();
}

export async function completeSchoolEmail(email: string, apiKey: string, model = DEFAULT_OPENROUTER_MODEL) {
  return withOpenRouterRetry(async () => {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: `${SCHOOL_MAIL_PROMPT}\n\nReturn only JSON with keys keep and items.\n\nEmail:\n${email}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new OpenRouterHttpError(response.status, `OpenRouter returned ${response.status}`);
    }

    const payload = (await response.json()) as ChatCompletion;
    const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error(payload.error?.message || "OpenRouter returned an empty completion.");
    return text;
  });
}

export function parsedEmailFromCompletion(text: string): ParsedEmail {
  const parsed = parsedEmailSchema.parse(JSON.parse(extractJson(text)));
  return {
    ...parsed,
    items: parsed.items.map((item) => ({
      ...item,
      action_required: item.action_required ?? item.entities.actions.length > 0,
      due_date: item.due_date ?? null,
    })),
  };
}

export async function parseSchoolEmail(email: string, apiKey: string, model = DEFAULT_OPENROUTER_MODEL): Promise<ParsedEmail> {
  const text = await completeSchoolEmail(email, apiKey, model);
  return parsedEmailFromCompletion(text);
}

export function draftsFromParsedEmail(parsed: ParsedEmail): { items: DraftItem[]; discardReason: string | null } {
  if (!parsed.keep) {
    return { items: [], discardReason: "No homework, date, or action for your girls." };
  }
  const items: DraftItem[] = [];
  for (const item of parsed.items) {
    if (item.category === "ignore") continue;
    const grades = item.entities.grades as Grade[];
    const section = item.category as Section;
    const when = item.due_date ?? null;
    const actionRequired = item.action_required ?? item.entities.actions.length > 0;
    items.push({
      title: item.summary.slice(0, 180),
      section,
      actionRequired,
      actionText: actionRequired ? (item.entities.actions[0] ?? item.summary).slice(0, 220) : null,
      dueOn: section === "event" ? null : when,
      eventOn: section === "event" ? when : null,
      childGrades: grades,
      scope: grades.length === 0 ? "school" : grades.length === 3 ? "all" : "child",
      reason: item.summary.slice(0, 280),
    });
  }
  if (items.length === 0) {
    return { items, discardReason: "No homework, date, or action for your girls." };
  }
  return { items, discardReason: null };
}
