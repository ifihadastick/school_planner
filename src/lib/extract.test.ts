import assert from "node:assert/strict";
import { extractSchoolMail, findDates, parseMail } from "./extract.ts";

const anchor = "2026-12-18";

assert.deepEqual(findDates("Picture day is December 19.", anchor), ["2026-12-19"]);
assert.deepEqual(findDates("Permission slips are due Friday.", anchor), ["2026-12-18"]);
assert.deepEqual(findDates("Meet tomorrow at 8.", anchor), ["2026-12-19"]);

const fifth = extractSchoolMail(
  {
    subject: "5th grade museum",
    from: "school@example.com",
    body: "The 5th grade museum trip is Thursday. Bring a sack lunch.",
    sentOn: anchor,
  },
  anchor,
);
assert.equal(fifth.items.length, 0);

const seventh = extractSchoolMail(
  {
    subject: "7th grade science",
    from: "teacher@example.com",
    body: "7th grade science fair boards are due December 19. Please bring the display board.",
    sentOn: anchor,
  },
  anchor,
);
assert.ok(seventh.items.length >= 1);
assert.ok(seventh.items.every((item) => item.childGrades.includes("7")));
assert.ok(seventh.items.some((item) => item.actionRequired));

const closure = extractSchoolMail(
  {
    subject: "No school Friday",
    from: "district@example.com",
    body: "No school Friday. The campus is closed for weather.",
    sentOn: anchor,
  },
  anchor,
);
assert.equal(closure.items.length > 0, true);
assert.equal(closure.items[0]?.scope, "school");

const parsed = parseMail("Subject: Kindergarten party\nFrom: Room 1 <room1@school.org>\nDate: Fri, 18 Dec 2026 08:00:00 -0600\n\nKindergarten party is December 20. Please bring a snack.");
assert.equal(parsed.subject, "Kindergarten party");
assert.match(parsed.from, /room1@school.org/);
const kinder = extractSchoolMail(parsed, anchor);
assert.ok(kinder.items.some((item) => item.childGrades.includes("K")));

const thanks = extractSchoolMail(
  {
    subject: "Thank you",
    from: "teacher@example.com",
    body: "Hello 7th grade parents, Thank you so very much for the sweet and generous Christmas gift. It was so kind of you all to bless me in that way. I have loved getting to know your children and teaching them so far this year. They are truly a blessing.",
    sentOn: anchor,
  },
  anchor,
);
assert.equal(thanks.items.length, 0);

const bringThanks = extractSchoolMail(
  {
    subject: "A Heartfelt Thank You!",
    from: "teacher@example.com",
    body: "Each child brings something so special to our classroom, and I feel incredibly grateful. They bring hope that only He can bring.",
    sentOn: anchor,
  },
  anchor,
);
assert.equal(bringThanks.items.length, 0);

const correction = extractSchoolMail(
  {
    subject: "2nd Quarter Project Presentation Schedule Correction",
    from: "teacher@example.com",
    body: '<html><head><meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1"></head><body><p>My previous email gave the date of Thursday as December 8th when it should have said December 10th.</p></body></html>',
    sentOn: anchor,
  },
  anchor,
);
assert.equal(correction.items.length, 1);
assert.equal(correction.items[0]?.title.includes("<"), false);
assert.match(correction.items[0]?.title ?? "", /December 10th/);
assert.equal(correction.items[0]?.dueOn, "2026-12-10");

const review = extractSchoolMail(
  {
    subject: "FCS Prealgebra Midterm Review",
    from: "teacher@example.com",
    body: "After the students finished their Opportunity in class today, I passed out the review packet. Please check answers (attached) and bring to class Wednesday, December 9. They will have more review in class and for homework on Wednesday, December 9. 9, and then the Prealgebra Midterm will be in class Friday, December 11. They will take the Prealgebra Midterm in class on Friday, December 11. and due dates. Remember formulas, definitions, and examples.",
    sentOn: "2026-12-04",
  },
  "2026-12-04",
);
assert.ok(review.items.length >= 1);
assert.ok(review.items.every((item) => item.childGrades.includes("7") && !item.childGrades.includes("4")));
assert.equal(review.items.some((item) => /passed out|formulas|^9,|and due dates/i.test(item.title)), false);
assert.ok(review.items.some((item) => /midterm/i.test(item.title) && item.dueOn === "2026-12-11"));

const practice = extractSchoolMail(
  {
    subject: "FCS Prealgebra Midterm Practice Exam",
    from: "teacher@example.com",
    body: "They may use a 3x5 notecard with any helpful information written on it. They will take the Midterm Exam in class on Friday. They should complete it AND bring to class on Friday.",
    sentOn: "2026-12-04",
  },
  "2026-12-04",
);
assert.ok(practice.items.some((item) => /midterm exam/i.test(item.title) && item.childGrades.includes("7")));
assert.equal(practice.items.some((item) => item.childGrades.includes("4")), false);

console.log("extract rules ok");
