// Tests for js/lesson-parser.js. Usage: node --test tools/test-parser.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseLesson, parseInfo, exerciseRun, stepFiles } = require("../js/lesson-parser.js");

const fence = (info, body) => "```" + info + "\n" + body + "\n```\n";
const lesson = (...blocks) => "---\ntitle: T\n---\n\n" + blocks.join("\n");

test("parseInfo reads the language, the role, attributes and flags", () => {
  assert.deepEqual(parseInfo("turtle exercise file=shapes.ttl readonly"), {
    lang: "turtle",
    role: "exercise",
    attrs: { file: "shapes.ttl", readonly: true },
  });
  assert.deepEqual(parseInfo("python tests report"), { lang: "python", role: "tests", attrs: { report: true } });
  assert.deepEqual(parseInfo("sql file=db.sql"), { lang: "sql", role: "", attrs: { file: "db.sql" } });
  assert.deepEqual(parseInfo("turtle file=shapes.ttl readonly"), { lang: "turtle", role: "", attrs: { file: "shapes.ttl", readonly: true } });
});

test("a Python exercise has one part with no file", () => {
  const l = parseLesson(lesson(fence("python exercise", "x = 1"), fence("python tests", "def test_a(): pass"), fence("python solution", "x = 2")));
  const ex = l.steps[0].blocks[0];
  assert.equal(ex.type, "exercise");
  assert.deepEqual(ex.parts, [{ lang: "python", file: null, starter: "x = 1", solution: "x = 2" }]);
});

test("a file block is editable and is written before runs in its step", () => {
  const l = parseLesson(lesson(fence("sql file=db.sql", "CREATE TABLE t (a);"), fence("python example", "print(1)")));
  const [file] = l.steps[0].blocks;
  assert.deepEqual(file, { type: "file", lang: "sql", file: "db.sql", code: "CREATE TABLE t (a);", readonly: false });
  assert.deepEqual(stepFiles(l.steps[0]), { "db.sql": "CREATE TABLE t (a);" });
  assert.deepEqual(stepFiles(l.steps[0], { "db.sql": "changed" }), { "db.sql": "changed" });
});

test("exercise blocks before the tests block are parts of one exercise, and solutions match by file", () => {
  const l = parseLesson(
    lesson(
      fence("turtle exercise file=mapping.ttl", "M0"),
      fence("turtle exercise file=shapes.ttl", "S0"),
      fence("python run", "print('run')"),
      fence("python tests report", "def test_a(): pass"),
      fence("turtle solution file=shapes.ttl", "S1"),
      fence("turtle solution file=mapping.ttl", "M1")
    )
  );
  const step = l.steps[0];
  const ex = step.blocks[0];
  assert.equal(step.blocks.length, 1);
  assert.equal(ex.report, true);
  assert.deepEqual(ex.parts.map((p) => [p.file, p.starter, p.solution]), [
    ["mapping.ttl", "M0", "M1"],
    ["shapes.ttl", "S0", "S1"],
  ]);
  assert.deepEqual(exerciseRun(step, ex, ["M2", "S2"]), { code: "print('run')", files: { "mapping.ttl": "M2", "shapes.ttl": "S2" } });
});

test("a file exercise also gets the other file blocks of its step", () => {
  const l = parseLesson(
    lesson(
      fence("sql file=db.sql", "SQL"),
      fence("turtle exercise file=mapping.ttl", "M0"),
      fence("python tests", "def test_a(): pass"),
      fence("turtle solution", "M1")
    )
  );
  const step = l.steps[0];
  const ex = step.blocks.find((b) => b.type === "exercise");
  assert.equal(ex.parts[0].solution, "M1");
  assert.deepEqual(exerciseRun(step, ex, ["M2"], { "db.sql": "SQL2" }).files, { "db.sql": "SQL2", "mapping.ttl": "M2" });
});

test("a new exercise starts after a tests block", () => {
  const l = parseLesson(
    lesson(
      fence("python exercise", "a"),
      fence("python tests", "def test_a(): pass"),
      fence("python exercise", "b"),
      fence("python tests", "def test_b(): pass")
    )
  );
  assert.equal(l.steps[0].blocks.filter((b) => b.type === "exercise").length, 2);
});

test("other code blocks are static code with their language", () => {
  const l = parseLesson(lesson(fence("turtle", "ex:a ex:b ex:c .")));
  assert.deepEqual(l.steps[0].blocks[0], { type: "code", lang: "turtle", code: "ex:a ex:b ex:c ." });
});

test("mistakes in a lesson file give clear errors", () => {
  assert.throws(() => parseLesson(lesson(fence("turtle exercise", "x"), fence("python tests", ""))), /needs a file name/);
  assert.throws(() => parseLesson(lesson(fence("sql file=../db.sql", "x"))), /relative path/);
  assert.throws(() => parseLesson(lesson(fence("sql file=a.sql", "x"), fence("sql file=a.sql", "y"))), /two blocks/);
  assert.throws(() => parseLesson(lesson(fence("python exercise", "x"))), /no tests block/);
  assert.throws(
    () => parseLesson(lesson(fence("python exercise", "x"), fence("python run", "y"), fence("python tests", "def test_a(): pass"))),
    /cannot also have a run block/
  );
  assert.throws(
    () => parseLesson(lesson(fence("turtle exercise file=a.ttl", "x"), fence("python tests", "def test_a(): pass"), fence("turtle solution file=b.ttl", "y"))),
    /does not match/
  );
  assert.throws(() => parseLesson(lesson(fence("python exampel", "x"))), /unknown word/);
});
