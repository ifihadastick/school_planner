import assert from "node:assert/strict";
import { applyGradeGate, detectGrades, worthKeepingDespiteDiscard, type DraftItem } from "./grades.ts";

const base: DraftItem = {
  title: "School note",
  section: "remember",
  actionRequired: false,
  actionText: null,
  dueOn: null,
  eventOn: null,
  childGrades: [],
  scope: "school",
  reason: "test",
};

function gate(text: string, item: Partial<DraftItem> = {}) {
  return applyGradeGate({ ...base, ...item }, text);
}

const fifth = gate("The 5th grade museum trip is Thursday.");
assert.equal(fifth.keep, false);

const seventh = gate("7th grade science fair boards are due Friday.");
assert.equal(seventh.keep, true);
if (seventh.keep) assert.deepEqual(seventh.item.childGrades, ["7"]);

const kinder = gate("Kindergarten pumpkin day is next week.");
assert.equal(kinder.keep, true);
if (kinder.keep) assert.deepEqual(kinder.item.childGrades, ["K"]);

const fourth = gate("Please send supplies for fourth grade art.");
assert.equal(fourth.keep, true);
if (fourth.keep) assert.deepEqual(fourth.item.childGrades, ["4"]);

const range = gate("Grades 3-5 have an assembly.");
assert.equal(range.keep, true);
if (range.keep) assert.deepEqual(range.item.childGrades, ["4"]);

const k4 = gate("K-4 concert rehearsal is Tuesday.");
assert.equal(k4.keep, true);
if (k4.keep) assert.deepEqual(k4.item.childGrades, ["K", "4"]);

const elementary = gate("Lincoln Elementary early dismissal at 1pm.");
assert.equal(elementary.keep, true);
if (elementary.keep) assert.deepEqual(elementary.item.childGrades, ["4", "K"]);

const elementaryFifth = gate("Lincoln Elementary 5th grade field day.");
assert.equal(elementaryFifth.keep, false);

const middle = gate("North Middle School picture day is Monday.");
assert.equal(middle.keep, true);
if (middle.keep) assert.deepEqual(middle.item.childGrades, ["7"]);

const eighth = gate("8th grade dance permission slips are due.");
assert.equal(eighth.keep, false);

const closure = gate("No school Friday. The campus is closed for weather.");
assert.equal(closure.keep, true);
if (closure.keep) assert.equal(closure.item.scope, "school");

const untagged = gate("Please update your contact information in the parent portal.");
assert.equal(untagged.keep, true);
if (untagged.keep) assert.equal(untagged.item.scope, "school");

const high = gate("High school open house is Saturday.");
assert.equal(high.keep, false);

const pages = gate("Complete problems 1-4 in the packet.");
assert.equal(pages.keep, true);
if (pages.keep) assert.deepEqual(pages.item.childGrades, []);

const prealgebra = gate("FCS Prealgebra Midterm Review problems 1-4.");
assert.equal(prealgebra.keep, true);
if (prealgebra.keep) assert.deepEqual(prealgebra.item.childGrades, ["7"]);

assert.equal(worthKeepingDespiteDiscard("5th grade newsletter"), false);
assert.equal(worthKeepingDespiteDiscard("Early dismissal tomorrow at noon."), true);
assert.equal(worthKeepingDespiteDiscard("7th grade homework packet"), true);
assert.ok(detectGrades("grade 7 orchestra").has("7"));

console.log("grade rules ok");
