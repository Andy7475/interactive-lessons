// Renders one lesson page: steps, multiple-choice questions and code exercises.

(function () {
  "use strict";

  const $ = (sel, el = document) => el.querySelector(sel);
  const h = (tag, attrs = {}, ...children) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };
  const md = (text) => marked.parse(text);
  const mdInline = (text) => marked.parseInline(text);

  const FAILS_BEFORE_SOLUTION = 2;
  const FAILS_BEFORE_SOLUTION_CAPSTONE = 3;

  // ---------- Editor ----------

  function createEditor(parent, code, { onChange, onCtrlEnter }) {
    if (window.CodeMirror) {
      const cm = CodeMirror(parent, {
        value: code,
        mode: "python",
        lineNumbers: true,
        indentUnit: 4,
        tabSize: 4,
        matchBrackets: true,
        viewportMargin: Infinity,
        extraKeys: {
          Tab: (ed) => (ed.somethingSelected() ? ed.indentSelection("add") : ed.replaceSelection("    ")),
          "Shift-Tab": (ed) => ed.indentSelection("subtract"),
          "Ctrl-Enter": () => onCtrlEnter(),
          "Cmd-Enter": () => onCtrlEnter(),
        },
      });
      cm.on("change", () => onChange(cm.getValue()));
      return { get: () => cm.getValue(), set: (v) => cm.setValue(v), refresh: () => cm.refresh() };
    }
    const ta = h("textarea", { class: "fallback-editor", spellcheck: "false" });
    ta.value = code;
    ta.rows = Math.max(3, code.split("\n").length + 1);
    ta.addEventListener("input", () => onChange(ta.value));
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end");
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onCtrlEnter();
      }
    });
    parent.append(ta);
    return { get: () => ta.value, set: (v) => (ta.value = v), refresh: () => {} };
  }

  // ---------- Page state ----------

  const params = new URLSearchParams(location.search);
  const lessonId = params.get("l");
  let lesson, course, catalogEntry, nextEntry, runner, progress;

  function saveProgress() {
    Progress.save(lessonId, progress);
  }

  function setPythonStatus(state, detail) {
    const el = $("#python-status");
    el.dataset.state = state;
    el.textContent =
      state === "loading" ? "Loading Python…" : state === "ready" ? "Python ready" : "Python failed to load: " + detail;
    document.body.classList.toggle("python-ready", state === "ready");
  }

  function updateProgressBar() {
    const total = lesson.steps.length;
    const done = progress.done ? total : progress.reached;
    $("#progress-bar > div").style.width = `${(100 * done) / total}%`;
    $("#progress-text").textContent = progress.done ? "Lesson complete" : `Step ${progress.reached + 1} of ${total}`;
  }

  // ---------- Output ----------

  function renderOutput(outEl, result, mode, report) {
    outEl.replaceChildren();
    outEl.hidden = false;
    if (result.stdout) outEl.append(h("pre", { class: "stdout" }, result.stdout));
    if (result.error) outEl.append(h("pre", { class: "error" }, result.error));
    if (mode === "check" && !result.error && report) {
      renderReport(outEl, result.tests);
    } else if (mode === "check" && !result.error) {
      const failed = result.tests.find((t) => !t.passed);
      const passedCount = result.tests.filter((t) => t.passed).length;
      if (!failed) {
        outEl.append(h("div", { class: "feedback ok" }, `✓ Correct. All ${passedCount} checks passed.`));
      } else {
        outEl.append(
          h(
            "div",
            { class: "feedback bad" },
            h("div", { class: "feedback-title" }, `✗ ${failed.name}`),
            h("pre", {}, failed.message)
          )
        );
      }
    }
    if (mode === "run" && !result.stdout && !result.error) {
      outEl.append(h("div", { class: "muted" }, "The code ran and printed nothing."));
    }
  }

  // Capstone exercises list every check: a summary line, then one row for each check.
  function renderReport(outEl, tests) {
    const passedCount = tests.filter((t) => t.passed).length;
    const allPassed = passedCount === tests.length && tests.length > 0;
    outEl.append(
      h(
        "div",
        { class: "feedback " + (allPassed ? "ok" : "bad") },
        allPassed ? `✓ Capstone complete. All ${tests.length} checks passed.` : `${passedCount} of ${tests.length} checks passed.`
      )
    );
    const list = h("ul", { class: "report" });
    for (const t of tests) {
      list.append(
        h(
          "li",
          { class: t.passed ? "pass" : "fail" },
          h("span", { class: "report-mark" }, t.passed ? "✓" : "✗"),
          h("span", { class: "report-name" }, t.name),
          t.passed ? null : h("pre", {}, t.message)
        )
      );
    }
    outEl.append(list);
  }

  async function execute(button, outEl, payload) {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = runner && document.body.classList.contains("python-ready") ? "Running…" : "Waiting for Python…";
    try {
      const result = await runner.run(payload);
      renderOutput(outEl, result, payload.mode, payload.report);
      return result;
    } catch (err) {
      renderOutput(outEl, { stdout: "", error: err.message, tests: [] }, "run");
      return null;
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  const setupFor = (step) => lesson.setup + step.setup;

  // ---------- Diagrams ----------

  let mermaidLoading = null;
  function loadMermaid() {
    if (!mermaidLoading) {
      mermaidLoading = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "vendor/mermaid.min.js";
        script.onload = () => {
          const dark = matchMedia("(prefers-color-scheme: dark)").matches;
          mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "neutral", securityLevel: "strict" });
          resolve(mermaid);
        };
        script.onerror = () => reject(new Error("Could not load the diagram library."));
        document.head.append(script);
      });
    }
    return mermaidLoading;
  }

  function renderMermaid(block) {
    const pre = h("pre", { class: "mermaid" }, block.code);
    const wrap = h("div", { class: "block diagram" }, pre);
    loadMermaid()
      .then((m) => m.run({ nodes: [pre] }))
      .catch((err) => wrap.append(h("pre", { class: "error" }, "Diagram error: " + err.message)));
    return { el: wrap };
  }

  // ---------- Blocks ----------

  function renderExample(step, block, key) {
    const wrap = h("div", { class: "block example" });
    const editorEl = h("div", { class: "editor" });
    const out = h("div", { class: "output", hidden: true });
    const saved = progress.code[key];
    let editor;
    const run = () => execute(runBtn, out, { setup: setupFor(step), code: editor.get(), mode: "run" });
    const runBtn = h("button", { class: "btn", onclick: run }, "Run");
    const resetBtn = h("button", { class: "btn link", onclick: () => editor.set(block.code) }, "Reset code");
    wrap.append(h("div", { class: "block-label" }, "Example: edit and run this code"), editorEl, h("div", { class: "actions" }, runBtn, resetBtn), out);
    editor = createEditor(editorEl, saved ?? block.code, {
      onChange: (v) => {
        progress.code[key] = v;
        saveProgress();
      },
      onCtrlEnter: run,
    });
    return { el: wrap, refresh: () => editor.refresh() };
  }

  function renderChoice(step, block, key, onPassed, alreadyPassed) {
    const wrap = h("div", { class: "block choice" });
    const list = h("div", { class: "options" });
    let solved = false;
    block.options.forEach((opt, i) => {
      const why = h("div", { class: "why", hidden: true, html: opt.why ? mdInline(opt.why) : "" });
      const btn = h("button", { class: "option", html: mdInline(opt.text) });
      const pick = () => {
        if (solved) return;
        btn.classList.add(opt.correct ? "correct" : "wrong");
        btn.disabled = true;
        if (opt.why) why.hidden = false;
        if (opt.correct) {
          solved = true;
          list.classList.add("solved");
          onPassed();
        }
      };
      btn.addEventListener("click", pick);
      list.append(h("div", { class: "option-wrap" }, btn, why));
      if (alreadyPassed && opt.correct) {
        solved = true;
        btn.classList.add("correct");
        btn.disabled = true;
        if (opt.why) why.hidden = false;
        list.classList.add("solved");
      }
    });
    wrap.append(h("div", { class: "block-label" }, "Choose one answer"), list);
    return { el: wrap, isDone: () => solved };
  }

  function renderExercise(step, block, key, onPassed, alreadyPassed) {
    const wrap = h("div", { class: "block exercise" });
    const editorEl = h("div", { class: "editor" });
    const out = h("div", { class: "output", hidden: true });
    const hintsEl = h("div", { class: "hints" });
    const solutionEl = h("div", { class: "solution", hidden: true });
    let fails = 0;
    let hintsShown = 0;
    let solved = alreadyPassed;
    let editor;

    const hintBtn = h("button", { class: "btn link", hidden: true }, "Show a hint");
    const solBtn = h("button", { class: "btn link", hidden: true }, "Show solution");

    const updateHelpButtons = () => {
      hintBtn.hidden = fails < 1 || hintsShown >= block.hints.length;
      const needed = block.report ? FAILS_BEFORE_SOLUTION_CAPSTONE : FAILS_BEFORE_SOLUTION;
      solBtn.hidden = !block.solution || fails < needed || !solutionEl.hidden;
    };

    hintBtn.addEventListener("click", () => {
      hintsEl.append(h("div", { class: "hint", html: md(block.hints[hintsShown]) }));
      hintsShown++;
      updateHelpButtons();
    });

    solBtn.addEventListener("click", () => {
      const pre = h("pre", {}, h("code", {}, block.solution));
      const useBtn = h("button", { class: "btn link", onclick: () => editor.set(block.solution) }, "Copy the solution into the editor");
      solutionEl.replaceChildren(h("div", { class: "block-label" }, "Solution"), pre, useBtn);
      solutionEl.hidden = false;
      updateHelpButtons();
    });

    const run = () => execute(runBtn, out, { setup: setupFor(step), code: editor.get(), mode: "run" });
    const check = async () => {
      const result = await execute(checkBtn, out, {
        setup: setupFor(step),
        code: editor.get(),
        tests: block.tests,
        mode: "check",
        report: block.report,
      });
      if (!result) return;
      const ok = !result.error && result.tests.length > 0 && result.tests.every((t) => t.passed);
      if (ok) {
        hintBtn.hidden = true;
        solBtn.hidden = true;
        if (!solved) {
          solved = true;
          wrap.classList.add("solved");
          onPassed();
        }
      } else {
        fails++;
        updateHelpButtons();
      }
    };

    const runBtn = h("button", { class: "btn secondary", onclick: run }, "Run");
    const checkBtn = h("button", { class: "btn", onclick: check }, "Check");
    const resetBtn = h("button", { class: "btn link", onclick: () => editor.set(block.starter) }, "Reset code");

    // Capstone exercises can show the test code, so the learner can read exactly what each check does.
    const testsEl = h("div", { class: "tests-code", hidden: true });
    const testsBtn = block.report
      ? h(
          "button",
          {
            class: "btn link",
            onclick: () => {
              if (!testsEl.childElementCount) {
                testsEl.append(h("div", { class: "block-label" }, "The checks"), h("pre", {}, h("code", {}, block.tests)));
              }
              testsEl.hidden = !testsEl.hidden;
              testsBtn.textContent = testsEl.hidden ? "Show the checks" : "Hide the checks";
            },
          },
          "Show the checks"
        )
      : null;

    if (block.report) wrap.classList.add("capstone");
    wrap.append(
      h(
        "div",
        { class: "block-label" },
        block.report
          ? "Capstone: write the code, then press Check (Ctrl+Enter). Every check is listed with its result."
          : "Exercise: change the code, then press Check (Ctrl+Enter)"
      ),
      editorEl,
      h("div", { class: "actions" }, checkBtn, runBtn, resetBtn, testsBtn, hintBtn, solBtn),
      out,
      testsEl,
      hintsEl,
      solutionEl
    );
    if (alreadyPassed) wrap.classList.add("solved");
    editor = createEditor(editorEl, progress.code[key] ?? block.starter, {
      onChange: (v) => {
        progress.code[key] = v;
        saveProgress();
      },
      onCtrlEnter: check,
    });
    return { el: wrap, isDone: () => solved, refresh: () => editor.refresh() };
  }

  // ---------- Steps ----------

  function renderStep(i) {
    const step = lesson.steps[i];
    const status = progress.status[i];
    const section = h("section", { class: "step", id: `step-${i + 1}` });
    section.append(h("div", { class: "step-number" }, `Step ${i + 1} of ${lesson.steps.length}`));
    if (status === "skipped") section.classList.add("skipped");

    const gates = [];
    const refreshers = [];
    const footer = h("div", { class: "step-footer" });

    const onGatePassed = () => {
      if (gates.every((g) => g.isDone())) {
        progress.status[i] = "passed";
        section.classList.remove("skipped");
        saveProgress();
        showContinue();
      }
    };

    step.blocks.forEach((block, b) => {
      const key = `${i}-${b}`;
      const passed = status === "passed";
      let r;
      if (block.type === "md") {
        section.append(h("div", { class: "prose", html: md(block.text) }));
        return;
      } else if (block.type === "mermaid") {
        r = renderMermaid(block);
      } else if (block.type === "example") {
        r = renderExample(step, block, key);
      } else if (block.type === "choice") {
        r = renderChoice(step, block, key, onGatePassed, passed);
        gates.push(r);
      } else if (block.type === "exercise") {
        r = renderExercise(step, block, key, onGatePassed, passed);
        gates.push(r);
      }
      section.append(r.el);
      if (r.refresh) refreshers.push(r.refresh);
    });

    const isCurrent = () => i === progress.reached && !progress.done;
    const isLast = i === lesson.steps.length - 1;

    const continueBtn = h("button", { class: "btn primary", onclick: () => advance(i) }, isLast ? "Finish lesson" : "Continue");
    const skipBtn = h(
      "button",
      {
        class: "btn link",
        onclick: () => {
          progress.status[i] = "skipped";
          section.classList.add("skipped");
          saveProgress();
          advance(i);
        },
      },
      "Skip this step"
    );

    function showContinue() {
      if (!isCurrent()) return;
      footer.replaceChildren(continueBtn);
    }

    if (isCurrent()) {
      if (!step.gated || status) footer.append(continueBtn);
      else footer.append(skipBtn);
    }
    if (status === "skipped") {
      section.prepend(h("div", { class: "skipped-note" }, "You skipped this step. You can complete it now."));
    }
    section.append(footer);
    $("#steps").append(section);
    refreshers.forEach((f) => f());
    return section;
  }

  function advance(i) {
    const footer = $(`#step-${i + 1} .step-footer`);
    if (footer) footer.replaceChildren();
    if (i === lesson.steps.length - 1) {
      progress.done = true;
      saveProgress();
      updateProgressBar();
      renderComplete(true);
      return;
    }
    progress.reached = i + 1;
    saveProgress();
    updateProgressBar();
    const section = renderStep(i + 1);
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderComplete(scroll) {
    const skipped = Object.entries(progress.status)
      .filter(([, s]) => s === "skipped")
      .map(([i]) => Number(i));
    const box = h(
      "section",
      { class: "complete", id: "complete" },
      h("h2", {}, "Lesson complete"),
      skipped.length
        ? h(
            "p",
            {},
            "You skipped these steps: ",
            skipped.map((i, n) => [n ? ", " : "", h("a", { href: `#step-${i + 1}` }, `step ${i + 1}`)])
          )
        : h("p", {}, "You completed every step."),
      h(
        "div",
        { class: "actions" },
        nextEntry ? h("a", { class: "btn primary", href: `lesson.html?l=${nextEntry.id}` }, `Next: ${nextEntry.title}`) : null,
        h("a", { class: "btn secondary", href: "index.html" }, "All lessons")
      )
    );
    $("#complete")?.remove();
    $("#steps").append(box);
    if (scroll) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- Start ----------

  function resolveUrl(path, base) {
    return new URL(path, base).href;
  }

  async function main() {
    if (!lessonId) {
      location.href = "index.html";
      return;
    }
    const catalog = await (await fetch("lessons/catalog.json")).json();
    for (const c of catalog.courses) {
      const idx = c.lessons.findIndex((l) => l.id === lessonId);
      if (idx >= 0) {
        course = c;
        catalogEntry = c.lessons[idx];
        nextEntry = c.lessons[idx + 1] || null;
      }
    }
    const lessonUrl = resolveUrl(`lessons/${lessonId}.md`, location.href);
    const resp = await fetch(lessonUrl);
    if (!resp.ok) throw new Error(`Lesson not found: ${lessonId}`);
    lesson = LessonParser.parseLesson(await resp.text());

    document.title = `${lesson.title} · Interactive lessons`;
    $("#course-title").textContent = course ? course.title : "";
    $("#lesson-title").textContent = lesson.title;

    // Packages: a name from the Pyodide distribution, or a path to a wheel relative to the site root.
    const packages = lesson.packages.map((p) => (p.includes("/") || p.endsWith(".whl") ? resolveUrl(p, location.href) : p));
    const files = lesson.files.map((f) => ({ name: f.split("/").pop(), url: resolveUrl(f, lessonUrl) }));
    runner = new PythonRunner({ packages, files, onStatus: setPythonStatus });
    runner.ready.catch(() => {});

    progress = Progress.get(lessonId);
    progress.reached = Math.min(progress.reached, lesson.steps.length - 1);
    updateProgressBar();
    for (let i = 0; i <= progress.reached; i++) renderStep(i);
    if (progress.done) renderComplete(false);
    if (progress.reached > 0 && !location.hash) {
      document.getElementById(`step-${progress.reached + 1}`)?.scrollIntoView({ block: "start" });
    }

    $("#reset-lesson").addEventListener("click", () => {
      if (!confirm("Clear your progress and code for this lesson?")) return;
      Progress.reset(lessonId);
      location.reload();
    });
  }

  main().catch((err) => {
    $("#steps").replaceChildren(h("pre", { class: "error" }, err.stack || String(err)));
  });
})();
