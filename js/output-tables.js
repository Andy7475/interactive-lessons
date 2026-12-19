// Finds Markdown tables in printed program output, so the page can show them as HTML tables.
// py/tables.py prints tables in this form. Any other printed Markdown table is found too.
//
// A table is a header line, a separator line, then zero or more row lines. Every line starts
// and ends with "|". The separator has one cell of dashes (optionally with ":") per column.
// A "|" inside a cell is written "\|".

(function (root) {
  "use strict";

  const ROW = /^\s*\|.*\|\s*$/;
  const SEPARATOR = /^\s*\|(\s*:?-+:?\s*\|)+\s*$/;

  // Splits a table line into its cells. "\|" is a literal "|" and "\\" is a literal "\".
  function cells(line) {
    const inner = line.trim().slice(1, -1);
    const out = [];
    let cur = "";
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i];
      if (c === "\\" && (inner[i + 1] === "|" || inner[i + 1] === "\\")) {
        cur += inner[++i];
      } else if (c === "|") {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += c;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function alignment(cell) {
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    return left && right ? "center" : right ? "right" : left ? "left" : "";
  }

  // Returns a list of parts: { type: "text", text } or { type: "table", header, align, rows }.
  function splitOutput(text) {
    const lines = text.split("\n");
    const parts = [];
    let buffer = [];
    const flush = () => {
      if (buffer.length) parts.push({ type: "text", text: buffer.join("\n") });
      buffer = [];
    };
    let i = 0;
    while (i < lines.length) {
      const header = lines[i];
      const sep = lines[i + 1];
      if (ROW.test(header) && sep !== undefined && SEPARATOR.test(sep) && cells(header).length === cells(sep).length) {
        const width = cells(header).length;
        const table = { type: "table", header: cells(header), align: cells(sep).map(alignment), rows: [] };
        i += 2;
        while (i < lines.length && ROW.test(lines[i]) && !(i + 1 < lines.length && SEPARATOR.test(lines[i + 1]))) {
          const row = cells(lines[i]);
          while (row.length < width) row.push("");
          table.rows.push(row.slice(0, width));
          i++;
        }
        flush();
        parts.push(table);
      } else {
        buffer.push(header);
        i++;
      }
    }
    // Drop the empty line that a final newline leaves at the end.
    if (buffer.length && buffer[buffer.length - 1] === "") buffer.pop();
    flush();
    return parts;
  }

  const api = { splitOutput };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OutputTables = api;
})(typeof self !== "undefined" ? self : this);
