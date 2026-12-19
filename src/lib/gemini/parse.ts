import { GoogleGenAI } from "@google/genai";
import { DEFAULT_GEMINI_MODEL, SCHOOL_MAIL_PROMPT } from "./prompt";
import { withRateLimitBackoff } from "./retry";
import { parsedEmailJsonSchema, parsedEmailSchema, type ParsedEmail } from "./schema";
import type { DraftItem, Grade, Section } from "../grades";

export async function parseSchoolEmail(email: string, apiKey: string, model = DEFAULT_GEMINI_MODEL): Promise<ParsedEmail> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await withRateLimitBackoff(() =>
    ai.interactions.create(
      {
        model,
        input: `${SCHOOL_MAIL_PROMPT}\n\nEmail:\n${email}`,
        automatic_continuation: false,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: parsedEmailJsonSchema,
        },
      },
      { timeout_ms: 60_000 },
    ),
  );
  const text = interaction.output_text;
  if (!text) throw new Error("Gemini returned an empty parse.");
  return parsedEmailSchema.parse(JSON.parse(text));
}

export function draftsFromGemini(parsed: ParsedEmail): { items: DraftItem[]; discardReason: string | null } {
  if (!parsed.keep) {
    return { items: [], discardReason: "No homework, date, or action for your girls." };
  }
  const items: DraftItem[] = [];
  for (const item of parsed.items) {
    if (item.category === "ignore") continue;
    const grades = item.entities.grades as Grade[];
    const section = item.category as Section;
    const when = item.due_date;
    items.push({
      title: item.summary.slice(0, 180),
      section,
      actionRequired: item.action_required,
      actionText: item.action_required ? (item.entities.actions[0] ?? item.summary).slice(0, 220) : null,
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
