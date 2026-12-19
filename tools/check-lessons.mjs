// Checks every lesson listed in lessons/catalog.json with local Python:
//  - the lesson file parses
//  - every example runs without an error
//  - every exercise solution passes all its tests
//  - every exercise starter code fails at least one test
//  - every choice block has exactly one correct option
// Each run happens in a new temporary folder that contains only the lesson's files
// (front matter "files") and the step's file blocks, as in the browser.
// Usage: node tools/check-lessons.mjs   (needs python3 with the lesson packages installed)

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { parseLesson, exerciseRun, stepFiles } = require(join(root, "js/lesson-parser.js"));

const catalog = JSON.parse(readFileSync(join(root, "lessons/catalog.json"), "utf8"));
const jobs = [];
const problems = [];

for (const course of catalog.courses) {
  for (const entry of course.lessons) {
    const file = join(root, "lessons", entry.id + ".md");
    let lesson;
    try {
      lesson = parseLesson(readFileSync(file, "utf8"));
    } catch (err) {
      problems.push(`${entry.id}: ${err.message}`);
      continue;
    }
    const dir = dirname(file);
    const lessonFiles = lesson.files.map((f) => join(dir, f));
    lesson.steps.forEach((step, i) => {
      const setup = lesson.setup + step.setup;
      const where = `${entry.id} step ${i + 1}`;
      step.blocks.forEach((b) => {
        const job = { dir, lessonFiles, setup, mode: "run" };
        if (b.type === "example") jobs.push({ ...job, where: `${where} example`, expect: "runs", code: b.code, files: stepFiles(step) });
        if (b.type === "choice" && b.options.filter((o) => o.correct).length !== 1)
          problems.push(`${where}: a choice block must have exactly one correct option`);
        if (b.type === "exercise") {
          b.parts.forEach((p) => {
            if (!p.solution.trim()) problems.push(`${where}: exercise part ${p.file || "(Python code)"} has no solution block`);
          });
          const check = { ...job, tests: b.tests, mode: "check", report: b.report };
          const solution = exerciseRun(step, b, b.parts.map((p) => p.solution));
          const starter = exerciseRun(step, b, b.parts.map((p) => p.starter));
          jobs.push({ ...check, where: `${where} solution`, expect: "passes", ...solution });
          jobs.push({ ...check, where: `${where} starter`, expect: "fails", ...starter });
        }
      });
    });
    console.log(`${entry.id}: ${lesson.steps.length} steps`);
  }
}

const out = execFileSync("python3", [join(root, "tools/run_jobs.py")], {
  input: JSON.stringify(jobs),
  maxBuffer: 64 * 1024 * 1024,
});
const results = JSON.parse(out.toString());
results.forEach((r, n) => {
  const job = jobs[n];
  const passed = !r.error && r.tests.length > 0 && r.tests.every((t) => t.passed);
  if (job.expect === "runs" && r.error) problems.push(`${job.where} raised an error:\n${r.error}`);
  if (job.expect === "passes" && !passed)
    problems.push(`${job.where} does not pass:\n${r.error || JSON.stringify(r.tests.find((t) => !t.passed))}`);
  if (job.expect === "fails" && passed) problems.push(`${job.where} passes the tests before any change`);
});

console.log(`${jobs.length} checks run.`);
if (problems.length) {
  console.error("\nProblems:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("All lessons OK.");
