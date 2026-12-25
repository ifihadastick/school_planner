"use client";

import { useEffect, useState } from "react";
import { extractSchoolMail, parseMail } from "@/lib/extract";
import type { DraftItem, Grade, Scope, Section } from "@/lib/grades";

const DATA_KEY = "school-planner-v1";
const EVENT = "school-planner";

export type Girl = {
  id: string;
  name: string;
  grade: string;
  color: string;
  sortOrder: number;
};

export type PlannerItem = {
  id: string;
  title: string;
  section: Section;
  actionRequired: boolean;
  actionText: string | null;
  dueOn: string | null;
  eventOn: string | null;
  scope: Scope;
  reason: string;
  status: "open" | "done" | "dismissed";
  snoozeUntil: string | null;
  grades: Grade[];
  sourceSubject: string;
  sourceFrom: string;
  gmailId: string | null;
  createdAt: string;
};

export type Discard = {
  id: string;
  subject: string;
  from: string;
  reason: string;
  createdAt: string;
};

export type PlannerData = {
  girls: Girl[];
  items: PlannerItem[];
  discards: Discard[];
  seen: string[];
};

const DEFAULT_GIRLS: Girl[] = [
  { id: "grade-7", name: "Grade 7", grade: "7", color: "#0f6e6e", sortOrder: 1 },
  { id: "grade-4", name: "Grade 4", grade: "4", color: "#b86e00", sortOrder: 2 },
  { id: "grade-k", name: "Kindergarten", grade: "K", color: "#c4523a", sortOrder: 3 },
];

function emptyData(): PlannerData {
  return { girls: DEFAULT_GIRLS, items: [], discards: [], seen: [] };
}

export function loadData(): PlannerData {
  if (typeof window === "undefined") return emptyData();
  try {
    const raw = window.localStorage.getItem(DATA_KEY);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw) as PlannerData;
    if (!parsed.girls?.length) parsed.girls = DEFAULT_GIRLS;
    parsed.items ??= [];
    parsed.discards ??= [];
    parsed.seen ??= [];
    return parsed;
  } catch {
    return emptyData();
  }
}

function write(data: PlannerData) {
  window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
  window.dispatchEvent(new Event(EVENT));
}

export function updateData(change: (data: PlannerData) => PlannerData) {
  write(change(loadData()));
}

function fingerprint(subject: string, from: string, body: string) {
  const source = `${subject}\n${from}\n${body}`.replace(/\s+/g, " ").trim().toLowerCase();
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

export function hasReadMail(seenId: string, gmailId: string | null = seenId) {
  const data = loadData();
  if (data.seen.includes(seenId)) return true;
  return Boolean(gmailId && data.items.some((item) => item.gmailId === gmailId));
}

export function rememberReadMail(seenId: string) {
  const data = loadData();
  if (data.seen.includes(seenId)) return;
  data.seen.push(seenId);
  write(data);
}

export function ingestMail(
  seenId: string,
  mail: { subject: string; from: string; body: string; sentOn: string | null },
  gmailId: string | null = null,
  extracted?: { items: DraftItem[]; discardReason: string | null },
) {
  const data = loadData();
  const seenBefore = data.seen.includes(seenId);
  if (seenBefore) {
    return { added: 0, discarded: 0, duplicate: true };
  }

  const closedTitles = new Set(
    data.items
      .filter((item) => gmailId && item.gmailId === gmailId && item.status !== "open")
      .map((item) => item.title.toLowerCase()),
  );
  if (gmailId) {
    data.items = data.items.filter((item) => item.gmailId !== gmailId || item.status !== "open");
  }

  const parsed = extracted ?? extractSchoolMail(mail);
  if (!seenBefore) data.seen.push(seenId);
  if (parsed.items.length === 0) {
    if (!seenBefore) {
      data.discards.unshift({
        id: crypto.randomUUID(),
        subject: mail.subject,
        from: mail.from,
        reason: parsed.discardReason ?? "Filtered out",
        createdAt: new Date().toISOString(),
      });
    }
    write(data);
    return { added: 0, discarded: seenBefore ? 0 : 1, duplicate: false };
  }
  let added = 0;
  for (const item of parsed.items) {
    if (closedTitles.has(item.title.toLowerCase())) continue;
    data.items.unshift({
      id: crypto.randomUUID(),
      title: item.title,
      section: item.section,
      actionRequired: item.actionRequired,
      actionText: item.actionText,
      dueOn: item.dueOn,
      eventOn: item.eventOn,
      scope: item.scope,
      reason: item.reason,
      status: "open",
      snoozeUntil: null,
      grades: item.childGrades,
      sourceSubject: mail.subject,
      sourceFrom: mail.from,
      gmailId,
      createdAt: new Date().toISOString(),
    });
    added += 1;
  }
  write(data);
  return { added, discarded: 0, duplicate: false };
}

export function addMail(raw: string) {
  const mail = parseMail(raw);
  return ingestMail(fingerprint(mail.subject, mail.from, mail.body), mail, null);
}

export function usePlanner() {
  const [data, setData] = useState<PlannerData>(emptyData);
  useEffect(() => {
    const refresh = () => setData(loadData());
    refresh();
    window.addEventListener(EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return data;
}

export function exportData() {
  return JSON.stringify(loadData(), null, 2);
}

export function importData(raw: string) {
  const parsed = JSON.parse(raw) as PlannerData;
  if (!Array.isArray(parsed.items) || !Array.isArray(parsed.girls)) {
    throw new Error("That file is not a School Planner backup.");
  }
  write({
    girls: parsed.girls,
    items: parsed.items ?? [],
    discards: parsed.discards ?? [],
    seen: parsed.seen ?? [],
  });
}
