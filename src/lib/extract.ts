import { addDays, todayISO } from "./dates.ts";
import { applyGradeGate, type DraftItem, type Section } from "./grades.ts";
import { toPlainText } from "./plain.ts";

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const SKIP =
  /unsubscribe|view in browser|view this email|privacy policy|manage preferences|facebook|instagram|twitter|download our app/i;

const TASK =
  /\b(homework|worksheet|assignment|study guide|project|science fair|book report|presentation|midterm|exam|quiz|opportunity|due|deadline|rsvp|permission|no school|early dismissal|picture day|field trip|concert|assembly|conference|open house|book fair|spirit day|practice|schedule|notecard)\b/i;

const PARENT_ACTION =
  /\b(rsvp|permission|sign and return|please sign|please bring|please register|bring (?:a|an|the|your|home|back)|bring to class|send in|send a|pay|payment|volunteer|please reply|sign up|signup|turn in|due by|due on|return this|register (?:by|asap|soon|your|online)|registration)\b/i;

export type ParsedMail = {
  subject: string;
  from: string;
  body: string;
  sentOn: string | null;
};

export function parseMail(raw: string): ParsedMail {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const splitAt = text.search(/\n\n/);
  const looksLikeEml = /^(from|subject|date|to|mime-version|content-type):/im.test(text.slice(0, 800));
  if (!looksLikeEml || splitAt === -1) {
    return { subject: firstLine(text), from: "", body: toPlainText(text), sentOn: null };
  }

  const headerBlock = text.slice(0, splitAt);
  const headers = unfoldHeaders(headerBlock);
  let body = text.slice(splitAt + 2);
  const encoding = headers["content-transfer-encoding"] ?? "";
  if (/quoted-printable/i.test(encoding)) body = decodeQuotedPrintable(body);
  if (/base64/i.test(encoding)) body = decodeBase64(body);
  body = toPlainText(body);
  const subject = decodeHeaderWords(headers.subject ?? "") || "(no subject)";
  const dateHeader = headers.date;
  return {
    subject,
    from: decodeHeaderWords(headers.from ?? ""),
    body,
    sentOn: dateHeader ? toISODate(new Date(dateHeader)) : null,
  };
}

function firstLine(text: string) {
  const line = text.split("\n").map((part) => part.trim()).find(Boolean);
  return (line ?? "School note").slice(0, 180);
}

function unfoldHeaders(block: string) {
  const headers: Record<string, string> = {};
  let current = "";
  for (const line of block.split("\n")) {
    if (/^\s/.test(line) && current) {
      headers[current] += ` ${line.trim()}`;
      continue;
    }
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) continue;
    current = match[1].toLowerCase();
    headers[current] = match[2];
  }
  return headers;
}

function decodeQuotedPrintable(value: string) {
  const joined = value.replace(/=\n/g, "");
  const bytes: number[] = [];
  for (let index = 0; index < joined.length; index += 1) {
    if (joined[index] === "=" && /^[0-9A-Fa-f]{2}$/.test(joined.slice(index + 1, index + 3))) {
      bytes.push(Number.parseInt(joined.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      bytes.push(joined.charCodeAt(index));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function decodeBase64(value: string) {
  try {
    const binary = atob(value.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}

function decodeHeaderWords(value: string) {
  return value
    .replace(/=\?UTF-8\?Q\?(.+?)\?=/gi, (_, encoded: string) =>
      decodeQuotedPrintable(encoded.replace(/_/g, " ")),
    )
    .replace(/\s+/g, " ")
    .trim();
}

function toISODate(date: Date) {
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function classify(text: string): Section {
  const source = text.toLowerCase();
  if (/\b(homework|worksheet|assignment|study guide|spelling list)\b/.test(source)) return "homework";
  if (/\b(project|science fair|book report|presentation|diorama)\b/.test(source)) return "project";
  if (/\b(field trip|concert|assembly|picture day|party|performance|conference|open house|carnival|book fair|spirit day)\b/.test(source)) {
    return "event";
  }
  if (/\b(due|deadline|permission|rsvp|payment|pay|sign up|signup|register|registration|form)\b/.test(source)) return "deadline";
  return "remember";
}

function weekdayOn(anchor: string, name: string, preferNext: boolean) {
  const target = WEEKDAYS.indexOf(name.toLowerCase());
  if (target < 0) return null;
  const [year, month, day] = anchor.split("-").map(Number);
  const current = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  let delta = (target - current + 7) % 7;
  if (preferNext && delta === 0) delta = 7;
  return addDays(anchor, delta);
}

export function findDates(text: string, anchor: string) {
  const found: string[] = [];
  const year = Number(anchor.slice(0, 4));
  const monthPattern =
    /\b(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/gi;
  for (const match of text.matchAll(monthPattern)) {
    const month = MONTHS[match[1].toLowerCase().replace(".", "")];
    const day = Number(match[2]);
    const namedYear = match[3] ? Number(match[3]) : year;
    if (!month || day < 1 || day > 31) continue;
    found.push(`${namedYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  for (const match of text.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g)) {
    const month = Number(match[1]);
    const day = Number(match[2]);
    let namedYear = match[3] ? Number(match[3]) : year;
    if (namedYear < 100) namedYear += 2000;
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    found.push(`${namedYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  if (/\btomorrow\b/i.test(text)) found.push(addDays(anchor, 1));
  if (/\btoday\b/i.test(text)) found.push(anchor);
  for (const match of text.matchAll(/\b(?:(next|this)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi)) {
    const iso = weekdayOn(anchor, match[2], match[1]?.toLowerCase() === "next");
    if (iso) found.push(iso);
  }
  return [...new Set(found)];
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function sentencesOf(body: string) {
  const sentences: string[] = [];
  for (const paragraph of body.split(/\n\s*\n/)) {
    const joined = paragraph.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();
    if (!joined) continue;
    for (const sentence of joined.split(/(?<=[.!?])\s+/)) {
      const clean = sentence.replace(/^[\s>*•\-–]+/, "").replace(/\s+/g, " ").trim();
      if (clean && !SKIP.test(clean)) sentences.push(clean);
    }
  }
  return sentences;
}

function isFragment(sentence: string) {
  const text = sentence.trim();
  if (!text || /[<>]/.test(text)) return true;
  if (/^[a-z,.;:]/.test(text) || /^\d+\s*,/.test(text)) return true;
  if (/^(and|or|but|so|then)\b/i.test(text)) return true;
  const words = wordCount(text);
  if (!/[.!?]$/.test(text) && words > 12) return true;
  if (words < 4 && !TASK.test(text) && !PARENT_ACTION.test(text)) return true;
  return false;
}

function isNarrative(sentence: string) {
  return (
    /\b(i passed out|i handed out|students finished|we finished|we covered|i taught|i did not)\b/i.test(sentence) &&
    !PARENT_ACTION.test(sentence) &&
    !/\b(homework|due|deadline|exam|midterm|quiz|please)\b/i.test(sentence)
  );
}

function isCourtesy(sentence: string) {
  return (
    /\b(thank you|thanks|grateful|blessing|merry christmas|so kind of you|heartfelt)\b/i.test(sentence) &&
    !TASK.test(sentence) &&
    !PARENT_ACTION.test(sentence)
  );
}

function isUseful(sentence: string) {
  if (isFragment(sentence) || isNarrative(sentence) || isCourtesy(sentence)) return false;
  if (/\bshould have (?:said|been|read)\b/i.test(sentence)) return findDates(sentence, "2026-01-01").length > 0;
  return TASK.test(sentence) || PARENT_ACTION.test(sentence);
}

function hasSchoolTask(text: string) {
  return TASK.test(text) || PARENT_ACTION.test(text);
}

function chosenDate(text: string, anchor: string) {
  const correction = text.match(/\bshould have (?:said|been|read)\b([\s\S]{0,80})/i);
  if (correction) {
    const corrected = findDates(correction[1], anchor);
    if (corrected[0]) return corrected[0];
  }
  return findDates(text, anchor)[0] ?? null;
}

function draftFrom(title: string, text: string, anchor: string): DraftItem {
  const section = classify(text);
  const action = PARENT_ACTION.test(text);
  const when = chosenDate(text, anchor);
  return {
    title: title.replace(/\s+/g, " ").trim().slice(0, 180) || "School note",
    section: action && section === "remember" ? "deadline" : section,
    actionRequired: action,
    actionText: action ? text.replace(/\s+/g, " ").trim().slice(0, 220) : null,
    dueOn: section === "event" ? null : when,
    eventOn: section === "event" ? when : null,
    childGrades: [],
    scope: "school",
    reason: text.replace(/\s+/g, " ").trim().slice(0, 280),
  };
}

function scoreSentence(sentence: string, anchor: string) {
  let value = 0;
  if (TASK.test(sentence)) value += 2;
  if (PARENT_ACTION.test(sentence)) value += 2;
  if (findDates(sentence, anchor).length > 0) value += 2;
  if (/[.!?]$/.test(sentence)) value += 1;
  if (sentence.length >= 40 && sentence.length <= 220) value += 1;
  return value;
}

export function extractSchoolMail(mail: ParsedMail, anchor = mail.sentOn ?? todayISO()) {
  const subject = toPlainText(mail.subject);
  const body = toPlainText(mail.body);
  const full = `${subject}\n${body}`;
  const seeded = draftFrom(subject, full, anchor);
  const emailGate = applyGradeGate(seeded, full);
  if (!emailGate.keep) {
    return { items: [] as DraftItem[], discardReason: emailGate.reason };
  }
  if (!hasSchoolTask(full)) {
    return { items: [] as DraftItem[], discardReason: "No homework, date, or action for your girls." };
  }

  const ranked = sentencesOf(body)
    .filter(isUseful)
    .sort((left, right) => scoreSentence(right, anchor) - scoreSentence(left, anchor) || right.length - left.length);

  const items: DraftItem[] = [];
  for (const line of ranked) {
    const lineGate = applyGradeGate(draftFrom(line, line, anchor), `${subject}\n${line}`);
    if (!lineGate.keep) continue;
    const specific = lineGate.item.childGrades.length > 0 || lineGate.item.scope !== "school";
    const item = specific
      ? lineGate.item
      : { ...lineGate.item, childGrades: emailGate.item.childGrades, scope: emailGate.item.scope };
    const key = item.title.toLowerCase();
    const covered = items.findIndex((existing) => {
      const have = existing.title.toLowerCase();
      return have.includes(key) || key.includes(have);
    });
    if (covered >= 0) {
      if (key.length > items[covered].title.length) items[covered] = item;
      continue;
    }
    items.push(item);
    if (items.length === 3) break;
  }

  if (items.length === 0 && isUseful(subject)) {
    items.push({ ...emailGate.item, title: subject, reason: subject });
  }
  if (items.length === 0) {
    return { items, discardReason: "No homework, date, or action for your girls." };
  }
  return { items, discardReason: null as string | null };
}
