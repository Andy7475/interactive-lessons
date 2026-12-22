// Finds pictures in printed program output, so the page can draw them.
//
// Python code prints a picture as three lines: "```visual <kind>", one line of JSON, and "```".
// Each kind has one function that draws it: OutputVisuals.register(kind, (data) => element).
// js/mapping-view.js draws the kind "mapping".

(function (root) {
  "use strict";

  const OPEN = /^```visual ([\w-]+)$/;
  const kinds = {};

  function register(kind, draw) {
    kinds[kind] = draw;
  }

  // Returns a list of parts: { type: "text", text } or { type: "visual", kind, data }.
  // A block that is not complete, or is not valid JSON, stays as text.
  function splitVisuals(text) {
    const lines = text.split("\n");
    const parts = [];
    let buffer = [];
    const flush = () => {
      if (buffer.length) parts.push({ type: "text", text: buffer.join("\n") });
      buffer = [];
    };
    for (let i = 0; i < lines.length; i++) {
      const open = lines[i].match(OPEN);
      if (open && lines[i + 2] === "```") {
        try {
          const data = JSON.parse(lines[i + 1]);
          flush();
          parts.push({ type: "visual", kind: open[1], data });
          i += 2;
          continue;
        } catch {
          // Not JSON: show the lines as text.
        }
      }
      buffer.push(lines[i]);
    }
    if (buffer.length === 1 && buffer[0] === "" && parts.length) buffer = [];
    flush();
    return parts;
  }

  function draw(part) {
    const fn = kinds[part.kind];
    if (!fn) throw new Error(`Unknown picture kind: ${part.kind}`);
    return fn(part.data);
  }

  const api = { splitVisuals, register, draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OutputVisuals = api;
})(typeof self !== "undefined" ? self : this);
