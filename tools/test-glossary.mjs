// Tests for the first part of js/glossary.js. Usage: node --test tools/test-glossary.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseGlossary, createMatcher, termsInLesson } = require("../js/glossary.js");
const { parseLesson } = require("../js/lesson-parser.js");

const found = (glossary, text) =>
  createMatcher(parseGlossary(glossary))
    .inText(text)
    .map((f) => [f.entry.term, text.slice(f.start, f.end)]);

test("entries have names, a definition and an id, and are sorted", () => {
  const entries = parseGlossary("# Glossary\n\n## zero width joiner\nAlso: ZWJ, joiner\nA code point.\n\nMore text.\n\n## `sys.path`\nOnly: `sys.path`, the path\nA list.\n");
  assert.deepEqual(entries, [
    { term: "`sys.path`", id: "sys-path", names: ["`sys.path`", "the path"], definition: "A list." },
    { term: "zero width joiner", id: "zero-width-joiner", names: ["zero width joiner", "ZWJ", "joiner"], definition: "A code point.\n\nMore text." },
  ]);
});

test("names that differ only in underscores have different ids", () => {
  const ids = parseGlossary("## package\nA.\n\n## `__package__`\nB.\n").map((e) => e.id);
  assert.equal(new Set(ids).size, 2);
});

test("mistakes in a glossary give clear errors", () => {
  assert.throws(() => parseGlossary("## a\n\n## b\nB.\n"), /"a" has no definition/);
  assert.throws(() => parseGlossary("## a\nA.\n\n## A\nB.\n"), /same link/);
  assert.throws(() => parseGlossary("## a\nAlso: c\nA.\n\n## b\nAlso: c\nB.\n"), /"c" is used twice/);
  assert.throws(() => parseGlossary("text\n## a\nA.\n"), /before the first term/);
});

test("whole words are found, with an added s, over a line break, and the longest name wins", () => {
  const g = "## mark\nM.\n\n## combining mark\nC.\n\n## byte\nB.\n";
  assert.deepEqual(found(g, "Combining\nmarks, a mark, Bytes, bytecode, 2-byte, remark"), [
    ["combining mark", "Combining\nmarks"],
    ["mark", "mark"],
    ["byte", "Bytes"],
  ]);
});

test("a name with a capital letter must match exactly", () => {
  assert.deepEqual(found("## NULL\nN.\n\n## UTF-8\nU.\n", "null NULL utf-8 UTF-8 UTF-8-SIG UTF-80"), [
    ["NULL", "NULL"],
    ["UTF-8", "UTF-8"],
  ]);
});

test("Only: replaces the name of the term", () => {
  assert.deepEqual(found("## record\nOnly: records, one record\nR.\n", "Do not record it. One record of 5 records."), [
    ["record", "One record"],
    ["record", "records"],
  ]);
});

test("a lesson uses the terms of its prose, tables, explanations and hints, not of headings, code or answers", () => {
  const names = ["prose", "cell", "why", "hint", "heading", "fenced", "answer", "link", "inline", "`code`"];
  const entries = parseGlossary(names.map((n) => `## ${n}\nX.\n`).join("\n"));
  const lesson = parseLesson(
    [
      "## heading",
      "- prose with `code` and `inline`, and a [link](x)",
      "",
      "| a |\n|---|\n| **cell** |",
      "",
      "```python\nfenced\n```",
      "```choice\n+ answer\n  : why\n```",
      "```python exercise\nx\n```",
      "```python tests\ndef test_a(): pass\n```",
      "```hint\nhint\n```",
    ].join("\n")
  );
  assert.deepEqual(termsInLesson(lesson, entries).map((e) => e.term).sort(), ["`code`", "cell", "hint", "prose", "why"]);
});
