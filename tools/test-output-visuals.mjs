// Tests for js/output-visuals.js. Usage: node --test tools/test-output-visuals.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { splitVisuals } = require("../js/output-visuals.js");

test("a picture between two lines of text", () => {
  assert.deepEqual(splitVisuals('before\n```visual mapping\n{"maps":[]}\n```\nafter\n'), [
    { type: "text", text: "before" },
    { type: "visual", kind: "mapping", data: { maps: [] } },
    { type: "text", text: "after\n" },
  ]);
});

test("a picture alone gives no empty text part", () => {
  assert.deepEqual(splitVisuals("```visual mapping\n{}\n```\n"), [{ type: "visual", kind: "mapping", data: {} }]);
});

test("a block that is not JSON or not closed stays as text", () => {
  for (const out of ["```visual mapping\nhello\n```\n", "```visual mapping\n{}"]) {
    assert.deepEqual(splitVisuals(out), [{ type: "text", text: out }]);
  }
});
