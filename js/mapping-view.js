// Draws an R2RML mapping: the rows of a table on the left, and the subject, predicate and object
// of one triple on the right, with lines from the cells that the triple was made from.
// The data comes from show_mapping in lessons/r2rml-shacl/r2rml.py.

(function () {
  "use strict";

  const SVG = "http://www.w3.org/2000/svg";
  const MAX_ROWS = 50;

  // Values come from the learner's files, so text is always added as text nodes, never as HTML.
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
    }
    node.append(...children.flat().filter((c) => c != null && c !== false));
    return node;
  }
  const code = (text) => el("code", {}, text);
  const listOf = (names) => names.flatMap((n, i) => [i ? ", " : "", code(n)]);

  const made = (step) => !!(step.subject.text && step.predicate?.text && step.object?.text);

  function draw(data) {
    const wrap = el("div", { class: "mv" });
    let map = data.maps[0];
    let at = 0; // the position in map.steps
    let allColumns = false;

    const go = (n, focus) => {
      at = Math.max(0, Math.min(map.steps.length - 1, n));
      render(focus);
    };

    function usedColumns(which) {
      const used = new Set();
      for (const s of map.steps) {
        if (which === "child") {
          s.subject.columns.forEach((c) => used.add(c));
          s.predicate?.columns.forEach((c) => used.add(c));
          if (s.join) s.join.on.forEach((j) => used.add(j.child));
          else s.object?.columns.forEach((c) => used.add(c));
        } else if (s.join && s.join.parent === which) {
          s.object.columns.forEach((c) => used.add(c));
          s.join.on.forEach((j) => used.add(j.parent));
        }
      }
      return used;
    }

    // roles is { column: ["s", "p", "o", "j"] } for the cells of the selected row.
    function table(view, used, selected, roles, side, onRow) {
      const shown = view.columns.map((name, i) => ({ name, i })).filter((c) => allColumns || used.has(c.name) || !used.size);
      const body = view.rows.slice(0, MAX_ROWS).map((row, r) =>
        el(
          "tr",
          {
            class: (r === selected ? "mv-selected" : "") + (onRow ? " mv-pick" : ""),
            tabindex: onRow ? "0" : null,
            "aria-selected": onRow ? String(r === selected) : null,
            "data-row": r,
            onclick: () => onRow?.(r),
            onkeydown: (e) => {
              if (onRow && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onRow(r);
              }
            },
          },
          shown.map(({ name, i }) => {
            const cellRoles = r === selected ? roles[name] || [] : [];
            return el(
              "td",
              { class: cellRoles.map((x) => `mv-${x}`).join(" "), "data-cell": r === selected ? `${side}:${name}` : null },
              row[i] === null ? el("span", { class: "mv-null" }, "NULL") : row[i]
            );
          })
        )
      );
      return el(
        "div",
        { class: "mv-scroll" },
        el("table", {}, el("thead", {}, el("tr", {}, shown.map((c) => el("th", {}, c.name)))), el("tbody", {}, body))
      );
    }

    // The text of a term. The parts that came from a cell are marked.
    const termText = (term) =>
      el("div", { class: "mv-term" }, term.pieces.map((p) => (p.column ? el("mark", { title: `from the column ${p.column}` }, p.text) : p.text)));

    function noteFor(role, term, step) {
      if (term.nulls.length) return [listOf(term.nulls), term.nulls.length > 1 ? " are NULL, so there is no " : " is NULL, so there is no ", `${role}.`];
      if (role === "object" && step.join) {
        if (step.join.row === null) {
          const nulls = step.join.on.filter((j) => j.value === null).map((j) => j.child);
          return nulls.length ? [listOf(nulls), " is NULL, so no parent row matches."] : ["No parent row matches, so there is no object."];
        }
        return ["The subject of the matching parent row, made by ", code(step.join.parent), "."];
      }
      if (!term.columns.length) return ["Written in the mapping. It uses no cell, so it is the same for every row."];
      const note = [term.columns.length > 1 ? "From the cells " : "From the cell ", listOf(term.columns), "."];
      for (const [raw, used] of term.encoded) note.push(" ", code(raw), " is written as ", code(used), " in an IRI.");
      return note;
    }

    function box(role, term, step) {
      const letter = role[0];
      if (!term) {
        return el("div", { class: `mv-box mv-empty mv-${letter}` }, el("div", { class: "mv-role" }, role), el("div", { class: "mv-note" }, "Not made, because there is no subject."));
      }
      return el(
        "div",
        { class: `mv-box mv-${letter}` + (term.text ? "" : " mv-empty"), "data-box": letter },
        el("div", { class: "mv-role" }, role),
        term.text ? termText(term) : el("div", { class: "mv-term mv-null" }, `no ${role}`),
        el("div", { class: "mv-rule" }, term.rule),
        el("div", { class: "mv-note" }, noteFor(role, term, step).flat())
      );
    }

    function summary(step) {
      const triples = map.steps.filter(made);
      if (made(step)) return `Triple ${triples.indexOf(step) + 1} of ${triples.length}`;
      return step.subject.text ? "No triple" : "No triples from this row";
    }

    function render(focus) {
      const step = map.steps[at];
      const tabs =
        data.maps.length > 1
          ? el(
              "div",
              { class: "mv-tabs" },
              data.maps.map((m) =>
                el(
                  "button",
                  { class: "mv-tab", "aria-pressed": String(m === map), onclick: () => ((map = m), (at = 0), render()) },
                  m.label
                )
              )
            )
          : null;
      const name = (t, kind) => (t.name ? [`${kind ? kind + " table" : "Table"} `, code(t.name)] : [`${kind ? kind + ": result" : "Result"} of the SQL query`]);
      if (!step) {
        const why = map.table.rows.length ? "This triples map makes no triples: it has no rr:class and no predicate-object map." : "The logical table has no rows.";
        wrap.replaceChildren(...[tabs, el("p", { class: "mv-note" }, why)].filter(Boolean));
        return;
      }

      // Which cells the selected triple uses.
      const child = {};
      const parent = {};
      const add = (roles, column, role) => (roles[column] = [...(roles[column] || []), role]);
      step.subject.columns.forEach((c) => add(child, c, "s"));
      step.predicate?.columns.forEach((c) => add(child, c, "p"));
      if (step.join) {
        step.join.on.forEach((j) => (add(child, j.child, "j"), add(parent, j.parent, "j")));
        step.object.columns.forEach((c) => add(parent, c, "o"));
      } else step.object?.columns.forEach((c) => add(child, c, "o"));

      const pickRow = (r) => go(map.steps.findIndex((s) => s.row === r), `tr[data-row="${r}"]`);
      const childUsed = usedColumns("child");
      const left = el(
        "div",
        { class: "mv-left" },
        el("div", { class: "mv-caption" }, ...name(map.table, step.join ? "Child" : ""), ". Choose a row."),
        table(map.table, childUsed, step.row, child, "child", pickRow)
      );
      if (map.table.rows.length > MAX_ROWS) left.append(el("div", { class: "mv-note" }, `The first ${MAX_ROWS} rows are shown.`));
      let hidden = childUsed.size > 0 && childUsed.size < map.table.columns.length;
      if (step.join) {
        const j = step.join;
        const used = usedColumns(j.parent);
        hidden = hidden || used.size < j.table.columns.length;
        left.append(
          el(
            "div",
            { class: "mv-caption mv-join-caption" },
            ...name(j.table, "Parent"),
            j.on.length ? ". Rows match where " : ".",
            j.on.flatMap((c, i) => [i ? " and " : "", code(c.parent), " = ", el("span", { class: "mv-j" }, c.value === null ? "NULL" : c.value), " (the child's ", code(c.child), ")"]),
            j.on.length ? "." : ""
          ),
          table(j.table, used, j.row, parent, "parent", null)
        );
      }
      if (hidden) {
        const box = el("input", { type: "checkbox", onchange: (e) => ((allColumns = e.target.checked), render(".mv-all input")) });
        box.checked = allColumns;
        left.append(el("label", { class: "mv-all" }, box, " Show unused columns"));
      }

      const right = el("div", { class: "mv-right" }, box("subject", step.subject, step), box("predicate", step.predicate, step), box("object", step.object, step));

      const button = (label, text, to, cls) =>
        el("button", { class: `btn secondary small ${cls}`, "aria-label": label, disabled: to < 0 || to >= map.steps.length, onclick: () => go(to, `.${cls}`) }, text);
      const nav = el(
        "div",
        { class: "mv-nav" },
        button("Previous triple", "← Previous", at - 1, "mv-prev"),
        el("span", { class: "mv-count", "aria-live": "polite" }, summary(step)),
        button("Next triple", "Next →", at + 1, "mv-next")
      );

      const triple = el(
        "div",
        { class: "mv-triple" },
        made(step)
          ? [el("span", { class: "mv-s" }, step.subject.text), " ", el("span", { class: "mv-p" }, step.predicate.text), " ", el("span", { class: "mv-o" }, step.object.text), " ."]
          : el("span", { class: "mv-null" }, step.subject.text ? "One term is missing, so there is no triple." : "The subject is missing, so this row gives no triples.")
      );

      const lines = document.createElementNS(SVG, "svg");
      lines.setAttribute("class", "mv-lines");
      lines.setAttribute("aria-hidden", "true");
      const body = el("div", { class: "mv-body" }, left, right, lines);
      const scrolls = [...wrap.querySelectorAll(".mv-scroll")].map((s) => s.scrollLeft);
      wrap.replaceChildren(...[tabs, nav, body, triple].filter(Boolean));
      wrap.querySelectorAll(".mv-scroll").forEach((s, i) => {
        s.scrollLeft = scrolls[i] || 0;
        s.addEventListener("scroll", connect);
      });
      if (focus) wrap.querySelector(focus)?.focus({ preventScroll: true });
      connect();
    }

    // Draws one line from each cell that was used to the box of its term.
    // The line follows the lower edge of the row, so it does not cover the text of other cells.
    function connect() {
      const body = wrap.querySelector(".mv-body");
      const lines = wrap.querySelector(".mv-lines");
      const step = map.steps[at];
      if (!body || !step) return;
      lines.replaceChildren();
      const origin = body.getBoundingClientRect();
      const rightEdge = wrap.querySelector(".mv-right").getBoundingClientRect();
      if (!origin.width || rightEdge.top > wrap.querySelector(".mv-left").getBoundingClientRect().bottom - 1) return; // stacked on a narrow screen
      const cell = (key) => [...body.querySelectorAll("[data-cell]")].find((c) => c.dataset.cell === key);
      const starts = {};
      const connectTerm = (letter, term, side) => {
        const target = wrap.querySelector(`[data-box="${letter}"]`);
        if (!term?.text || !target) return;
        term.columns.forEach((column, i) => {
          const from = cell(`${side}:${column}`);
          if (!from) return;
          const f = from.getBoundingClientRect();
          const pane = from.closest(".mv-scroll").getBoundingClientRect();
          const t = target.getBoundingClientRect();
          const x = f.left + f.width / 2;
          if (x < pane.left || x > pane.right) return; // scrolled out of view
          const lane = (starts[side] = (starts[side] ?? -1) + 1);
          const y = f.bottom - origin.top - 1 + lane * 3;
          const x1 = x - origin.left;
          const x2 = pane.right - origin.left;
          const x3 = t.left - origin.left;
          const y3 = t.top - origin.top + 16 + i * 6;
          const mid = (x2 + x3) / 2;
          const path = document.createElementNS(SVG, "path");
          path.setAttribute("d", `M${x1} ${y} H${x2} C${mid} ${y} ${mid} ${y3} ${x3} ${y3}`);
          path.setAttribute("class", `mv-${letter}`);
          const dot = document.createElementNS(SVG, "circle");
          dot.setAttribute("cx", x1);
          dot.setAttribute("cy", y);
          dot.setAttribute("r", 3);
          dot.setAttribute("class", `mv-${letter}`);
          lines.append(path, dot);
        });
      };
      connectTerm("s", step.subject, "child");
      connectTerm("p", step.predicate, "child");
      connectTerm("o", step.object, step.join ? "parent" : "child");
    }

    render();
    // The first drawing happens before the element is on the page, so it has no size yet.
    new ResizeObserver(connect).observe(wrap);
    return wrap;
  }

  OutputVisuals.register("mapping", draw);
})();
