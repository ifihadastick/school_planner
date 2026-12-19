export const SCHOOL_MAIL_PROMPT = `You extract parent tasks from one school email.

The family has three children: one in grade 7, one in grade 4, and one in kindergarten.
Return only what a parent needs to do or remember. Drop thank-you notes, holiday wishes, and mail with no homework, event, deadline, or parent action.

Rules:
- Prealgebra is grade 7.
- A page range or problem range, such as 1-4, is not a grade.
- Mail that is only about another grade does not apply. Set keep to false and return no items.
- When the email says an earlier date was wrong, use the corrected date.
- due_date is YYYY-MM-DD, or null when there is no date. The school is in America/Chicago.
- summary is one finished sentence. Do not copy HTML tags or a fragment that starts mid-sentence.
- action_required is true when a parent or student must bring, complete and bring, sign, pay, RSVP, register, or turn something in. Put that task in entities.actions. A test sitting on a date, with nothing to carry in, is a reminder and action_required is false.
- A teacher describing what already happened in class, such as "I passed out" a paper, is not a parent action.
- category is homework, project, event, deadline, remember, or ignore.
- Use one item per distinct task. Do not repeat the same task in shorter pieces.
- Every item must include entities.grades, entities.people, and entities.actions as arrays. Use an empty array when a list has no values.
- If the email should be ignored, set keep to false and return an empty items list.`;
