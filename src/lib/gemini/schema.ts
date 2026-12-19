import { z } from "zod";

const category = z.enum(["homework", "project", "event", "deadline", "remember", "ignore"]);
const grade = z.enum(["7", "4", "K"]);

const itemSchema = z.object({
  category,
  action_required: z.boolean().optional(),
  summary: z.string().min(1),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  entities: z
    .object({
      grades: z.array(grade).default([]),
      people: z.array(z.string()).default([]),
      actions: z.array(z.string()).default([]),
    })
    .default({ grades: [], people: [], actions: [] }),
});

export const parsedEmailSchema = z.object({
  keep: z.boolean(),
  items: z.array(itemSchema).max(5),
});

export type ParsedEmail = z.infer<typeof parsedEmailSchema>;

export const parsedEmailJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    keep: {
      type: "boolean",
      description: "False when the email has no parent action, date, or reminder for grade 7, grade 4, or kindergarten.",
    },
    items: {
      type: "array",
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          category: {
            type: "string",
            enum: ["homework", "project", "event", "deadline", "remember", "ignore"],
            description: "What kind of parent-facing item this is. Use ignore for thank-you notes and noise.",
          },
          action_required: {
            type: "boolean",
            description: "True only when a parent must do something, such as bring, sign, pay, RSVP, or register.",
          },
          summary: {
            type: "string",
            description: "One clean sentence a parent can read. No HTML and no mid-sentence fragment.",
          },
          due_date: {
            type: ["string", "null"],
            description: "The date that matters, as YYYY-MM-DD. Null when the email has no date. Use the corrected date when an earlier date was wrong.",
          },
          entities: {
            type: "object",
            additionalProperties: false,
            properties: {
              grades: {
                type: "array",
                items: { type: "string", enum: ["7", "4", "K"] },
                description: "Only grade 7, grade 4, or kindergarten. Prealgebra is grade 7. Page or problem ranges are not grades.",
              },
              people: {
                type: "array",
                items: { type: "string" },
                description: "Named teachers or students, if the email names them.",
              },
              actions: {
                type: "array",
                items: { type: "string" },
                description: "Short parent actions. Empty when nothing is required.",
              },
            },
            required: ["grades", "people", "actions"],
          },
        },
        required: ["category", "action_required", "summary", "due_date", "entities"],
      },
    },
  },
  required: ["keep", "items"],
} as const;
