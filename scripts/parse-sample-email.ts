import { parsedEmailFromCompletion } from "../src/lib/openrouter/parse.ts";
import { completeSampleEmail, openRouterModel } from "./openrouter/parse-email.ts";

const sample = `Subject: FCS Prealgebra Midterm Practice Exam

They may use a 3x5 notecard with any helpful information written on it.
They will take the Midterm Exam in class on Friday, December 11, 2026.
They should complete the practice exam AND bring it to class on Friday, December 11, 2026.`;

const completion = await completeSampleEmail(sample);
console.log(`model: ${openRouterModel()}`);
console.log(completion);
console.log(JSON.stringify(parsedEmailFromCompletion(completion), null, 2));
