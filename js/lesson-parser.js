// Parses a lesson Markdown file into front matter and a list of steps.
// The format is described in AUTHORING.md.
// This file has no browser dependencies, so it also runs in Node for tests.

(function (root) {
  "use strict";

  function parseFrontMatter(text) {
    const meta = {};
    if (!text.startsWith("---\n")) return { meta, body: text };
    const end = text.indexOf("\n---\n", 4);
    if (end === -1) return { meta, body: text };
    const lines = text.slice(4, end).split("\n");
    for (const line of lines) {
      const m = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (m) meta[m[1]] = m[2].trim();
    }
    return { meta, body: text.slice(end + 5) };
  }

  function splitList(value) {
    if (!value) return [];
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }

  // Splits the body into chunks of Markdown and fenced code blocks.
  // A line that is exactly "---" outside a code block starts a new step.
  function tokenize(body) {
    const lines = body.split("\n");
    const steps = [[]];
    let md = [];
    let fence = null; // { marker, info, lines }

    const flushMd = () => {
      const text = md.join("\n").trim();
      if (text) steps[steps.length - 1].push({ kind: "md", text });
      md = [];
    };

    for (const line of lines) {
      if (fence) {
        if (line.trim() === fence.marker) {
          steps[steps.length - 1].push({ kind: "fence", info: fence.info, text: fence.lines.join("\n") });
          fence = null;
        } else {
          fence.lines.push(line);
        }
        continue;
      }
      const open = line.match(/^(`{3,}|~{3,})\s*(.*)$/);
      if (open) {
        flushMd();
        fence = { marker: open[1], info: open[2].trim(), lines: [] };
        continue;
      }
      if (line.trim() === "---") {
        flushMd();
        steps.push([]);
        continue;
      }
      md.push(line);
    }
    if (fence) throw new Error("A code block is not closed: ```" + fence.info);
    flushMd();
    return steps.filter((s) => s.length > 0);
  }

  // Parses a choice block.
  //   - wrong option text
  //     : explanation shown when this option is picked
  //   + correct option text
  //     : explanation
  function parseChoice(text) {
    const options = [];
    for (const raw of text.split("\n")) {
      if (!raw.trim()) continue;
      const opt = raw.match(/^([+-])\s+(.*)$/);
      if (opt) {
        options.push({ correct: opt[1] === "+", text: opt[2], why: "" });
        continue;
      }
      const why = raw.match(/^\s+:\s?(.*)$/);
      if (why && options.length) {
        const o = options[options.length - 1];
        o.why = o.why ? o.why + " " + why[1] : why[1];
        continue;
      }
      throw new Error("Cannot read this line in a choice block: " + raw);
    }
    if (!options.some((o) => o.correct)) throw new Error("A choice block has no correct option (+).");
    return { type: "choice", options };
  }

  // Reads a code block's info string, for example "turtle exercise file=shapes.ttl".
  // Returns { lang, role, attrs }. A word with "=" is an attribute. A known role (see ROLES) is the role.
  // Any other word is a flag, stored as attrs[word] = true.
  function parseInfo(info) {
    const words = info.split(/\s+/).filter(Boolean);
    const lang = (words.shift() || "").toLowerCase();
    let role = "";
    const attrs = {};
    for (const w of words) {
      const eq = w.indexOf("=");
      if (eq > 0) attrs[w.slice(0, eq)] = w.slice(eq + 1);
      else if (!role && ROLES.has(w)) role = w;
      else attrs[w] = true;
    }
    return { lang, role, attrs };
  }

  const ROLES = new Set(["example", "exercise", "tests", "solution", "setup", "run"]);
  const FLAGS = new Set(["report", "readonly"]);

  function checkFileName(name, where) {
    if (!name || name === true) throw new Error(`${where}: file= needs a file name, for example file=mapping.ttl.`);
    if (name.startsWith("/") || name.split("/").includes("..")) {
      throw new Error(`${where}: the file name ${name} must be a relative path inside the working folder.`);
    }
    return name;
  }

  function buildSteps(tokenSteps) {
    return tokenSteps.map((tokens, index) => {
      const where = `Step ${index + 1}`;
      const blocks = [];
      let exercise = null;
      let stepSetup = "";
      const fileNames = new Set();
      const addFileName = (name) => {
        if (fileNames.has(name)) throw new Error(`${where}: two blocks in this step use file=${name}.`);
        fileNames.add(name);
      };
      for (const t of tokens) {
        if (t.kind === "md") {
          blocks.push({ type: "md", text: t.text });
          continue;
        }
        const { lang, role, attrs } = parseInfo(t.info);
        const unknown = Object.keys(attrs).filter((k) => attrs[k] === true && !FLAGS.has(k));
        if (lang === "python" && unknown.length) throw new Error(`${where}: unknown word "${unknown[0]}" in \`\`\`${t.info}.`);
        const file = attrs.file !== undefined ? checkFileName(attrs.file, where) : null;

        if (lang === "mermaid") {
          blocks.push({ type: "mermaid", code: t.text });
        } else if (lang === "choice") {
          blocks.push(parseChoice(t.text));
        } else if (lang === "hint") {
          if (!exercise) throw new Error(`${where}: a hint block must come after an exercise block.`);
          exercise.hints.push(t.text.trim());
        } else if (role === "exercise") {
          if (lang !== "python" && !file) {
            throw new Error(`${where}: a ${lang} exercise needs a file name, for example \`\`\`${lang} exercise file=data.${lang}.`);
          }
          // Exercise blocks that follow each other, before the tests block, are parts of one exercise.
          if (!exercise || exercise.tests) {
            exercise = { type: "exercise", parts: [], run: "", tests: "", hints: [], report: false };
            blocks.push(exercise);
          }
          if (!file && exercise.parts.some((p) => !p.file)) throw new Error(`${where}: an exercise can have only one Python part without file=.`);
          if (file) addFileName(file);
          exercise.parts.push({ lang, file, starter: t.text, solution: "" });
        } else if (role === "tests") {
          if (!exercise) throw new Error(`${where}: a tests block must come after an exercise block.`);
          exercise.tests = t.text;
          // "python tests report" runs every test and lists each result. Used for capstone exercises.
          exercise.report = !!attrs.report;
        } else if (role === "run") {
          if (!exercise) throw new Error(`${where}: a run block must come after an exercise block.`);
          exercise.run = t.text;
        } else if (role === "solution") {
          if (!exercise) throw new Error(`${where}: a solution block must come after an exercise block.`);
          const part =
            exercise.parts.length === 1 && !file
              ? exercise.parts[0]
              : exercise.parts.find((p) => (p.file || null) === file);
          if (!part) throw new Error(`${where}: the solution block ${t.info} does not match a part of the exercise.`);
          part.solution = t.text;
        } else if (lang === "python" && role === "example") {
          blocks.push({ type: "example", code: t.text });
        } else if (lang === "python" && role === "setup") {
          stepSetup += t.text + "\n";
        } else if (file) {
          // An editable file. Its text is written to the working folder before each run in this step.
          addFileName(file);
          blocks.push({ type: "file", lang, file, code: t.text, readonly: !!attrs.readonly });
        } else {
          // Any other code block is shown as static code, highlighted if the language is known.
          blocks.push({ type: "code", lang, code: t.text });
        }
      }
      for (const b of blocks) {
        if (b.type !== "exercise") continue;
        if (!b.tests.trim()) throw new Error(`${where}: an exercise has no tests block.`);
        const hasCode = b.parts.some((p) => !p.file);
        if (hasCode && b.run) throw new Error(`${where}: an exercise with a Python part cannot also have a run block.`);
      }
      return {
        index,
        blocks,
        setup: stepSetup,
        gated: blocks.some((b) => b.type === "choice" || b.type === "exercise"),
      };
    });
  }

  // Builds what one run of an exercise sends to Python.
  //   step:      the step that contains the exercise
  //   exercise:  the exercise block
  //   partTexts: the current text of each part, in order
  //   fileTexts: { name: text } for the file blocks of the step (their default text if not given)
  // Returns { code, files }. Files of the exercise replace file blocks with the same name.
  function exerciseRun(step, exercise, partTexts, fileTexts = {}) {
    const files = stepFiles(step, fileTexts);
    let code = exercise.run;
    exercise.parts.forEach((p, i) => {
      if (p.file) files[p.file] = partTexts[i];
      else code = partTexts[i];
    });
    return { code, files };
  }

  // The file blocks of a step as { name: text }.
  function stepFiles(step, fileTexts = {}) {
    const files = {};
    for (const b of step.blocks) {
      if (b.type === "file") files[b.file] = fileTexts[b.file] ?? b.code;
    }
    return files;
  }

  function parseLesson(text) {
    text = text.replace(/\r\n/g, "\n");
    const { meta, body } = parseFrontMatter(text);
    const tokenSteps = tokenize(body);

    // Setup blocks in the first chunk, before any other content, apply to the whole lesson.
    let lessonSetup = "";
    if (tokenSteps.length) {
      const first = tokenSteps[0];
      while (first.length && first[0].kind === "fence" && /^python\s+setup$/.test(first[0].info)) {
        lessonSetup += first.shift().text + "\n";
      }
      if (!first.length) tokenSteps.shift();
    }

    return {
      title: meta.title || "Untitled lesson",
      description: meta.description || "",
      packages: splitList(meta.packages),
      files: splitList(meta.files),
      fontToggle: meta["font-toggle"] || "",
      setup: lessonSetup,
      steps: buildSteps(tokenSteps),
    };
  }

  const api = { parseLesson, parseInfo, exerciseRun, stepFiles };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LessonParser = api;
})(typeof self !== "undefined" ? self : this);
