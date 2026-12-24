// Checks the glossary of every course in lessons/catalog.json:
//  - lessons/<course>/glossary.md exists and parses
//  - every lesson uses 5 to 30 of its terms
//  - every term is used by at least one lesson
// Usage: node tools/check-glossary.mjs            checks all courses
//        node tools/check-glossary.mjs unicode    checks one course and prints every place where a term is found

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const MIN_TERMS = 5;
const MAX_TERMS = 30;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { parseLesson } = require(join(root, "js/lesson-parser.js"));
const { parseGlossary, createMatcher, lessonTexts, termsInLesson } = require(join(root, "js/glossary.js"));

const only = process.argv[2];
const catalog = JSON.parse(readFileSync(join(root, "lessons/catalog.json"), "utf8"));
const courses = catalog.courses.filter((c) => !only || c.id === only);
const problems = [];
if (!courses.length) problems.push(`there is no course "${only}" in lessons/catalog.json`);

function printPlaces(entries, lessons) {
  const matcher = createMatcher(entries);
  const places = new Map(entries.map((e) => [e, []]));
  for (const { id, lesson } of lessons) {
    for (const text of lessonTexts(lesson)) {
      const add = (entry, start, end) =>
        places.get(entry).push(`${id}: ${text.slice(Math.max(0, start - 40), start)}[${text.slice(start, end)}]${text.slice(end, end + 30)}`.replace(/\s+/g, " "));
      // Inline code is matched as a whole, so hide it from the search in normal text.
      const prose = text.replace(/`[^`\n]+`/g, (code, at) => {
        const entry = matcher.inCode(code.slice(1, -1));
        if (entry) add(entry, at, at + code.length);
        return "`".repeat(code.length);
      });
      for (const { entry, start, end } of matcher.inText(prose)) add(entry, start, end);
    }
  }
  for (const [entry, found] of places) console.log(`\n${entry.term}\n  ${found.join("\n  ")}`);
}

for (const course of courses) {
  let entries;
  try {
    entries = parseGlossary(readFileSync(join(root, "lessons", course.id, "glossary.md"), "utf8"));
  } catch (err) {
    problems.push(`${course.id}: ${err.message}`);
    continue;
  }
  const lessons = course.lessons.map(({ id }) => ({ id, lesson: parseLesson(readFileSync(join(root, "lessons", id + ".md"), "utf8")) }));
  if (only) printPlaces(entries, lessons);
  const unused = new Set(entries);
  for (const { id, lesson } of lessons) {
    const used = termsInLesson(lesson, entries);
    used.forEach((e) => unused.delete(e));
    console.log(`${id}: ${used.length} terms`);
    if (used.length < MIN_TERMS || used.length > MAX_TERMS)
      problems.push(`${id} uses ${used.length} glossary terms. It must use ${MIN_TERMS} to ${MAX_TERMS}.`);
  }
  for (const e of unused) problems.push(`${course.id}: no lesson uses the term "${e.term}"`);
}

if (problems.length) {
  console.error("\nProblems:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("All glossaries OK.");
