// Tests for js/output-tables.js. Usage: node --test tools/test-output-tables.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { splitOutput } = require("../js/output-tables.js");

test("text with no table is one text part", () => {
  assert.deepEqual(splitOutput("hello\nworld\n"), [{ type: "text", text: "hello\nworld" }]);
});

test("a table between two lines of text", () => {
  const out = "before\n| id | name |\n|---|---|\n| 1 | Ada |\n| 2 | Bob |\nafter\n";
  assert.deepEqual(splitOutput(out), [
    { type: "text", text: "before" },
    { type: "table", header: ["id", "name"], align: ["", ""], rows: [["1", "Ada"], ["2", "Bob"]] },
    { type: "text", text: "after" },
  ]);
});

test("escaped bars stay in their cell, and alignment is read", () => {
  const [t] = splitOutput("| a | b |\n|:--|--:|\n| x\\|y | 2 |");
  assert.deepEqual(t.header, ["a", "b"]);
  assert.deepEqual(t.align, ["left", "right"]);
  assert.deepEqual(t.rows, [["x|y", "2"]]);
});

test("two tables printed one after the other are two tables", () => {
  const parts = splitOutput("| a |\n|---|\n| 1 |\n| b |\n|---|\n| 2 |\n");
  assert.equal(parts.length, 2);
  assert.deepEqual(parts.map((p) => p.header), [["a"], ["b"]]);
});

test("a line with bars but no separator line is text", () => {
  assert.deepEqual(splitOutput("| not | a table |\n"), [{ type: "text", text: "| not | a table |" }]);
});

test("a table with no rows", () => {
  assert.deepEqual(splitOutput("| a |\n|---|\n"), [{ type: "table", header: ["a"], align: [""], rows: [] }]);
});
