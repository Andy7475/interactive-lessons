// Glossary support. Each course has one file, lessons/<course>/glossary.md (format: AUTHORING.md).
//
// The first part has no browser dependencies, so it also runs in Node for tests and for
// tools/check-glossary.mjs: it parses the file and finds the terms in a lesson's text.
// The second part (attach) links the terms in the page, shows the tooltips and builds the glossary section.

(function (root) {
  "use strict";

  const marked = root.marked || require("../vendor/marked.umd.js");

  // ---------- Parsing ----------

  // "`sys.path`" matches inline code. Any other name matches normal text.
  const isCode = (name) => /^`[^`]+`$/.test(name);
  const slug = (term) =>
    term
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_]+/gu, "-")
      .replace(/^-|-$/g, "");

  // Returns [{ term, id, names, definition }], in alphabetical order.
  function parseGlossary(text) {
    const entries = [];
    let entry = null;
    for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
      const heading = line.match(/^## +(.+?)\s*$/);
      const names = line.match(/^(Also|Only):\s*(.+)$/);
      if (heading) {
        entry = { term: heading[1], id: slug(heading[1]), names: [heading[1]], definition: "" };
        entries.push(entry);
      } else if (!entry) {
        if (line.trim() && !line.startsWith("# ")) throw new Error(`Glossary: this line comes before the first term: ${line}`);
      } else if (names && !entry.definition.trim()) {
        const list = names[2].split(",").map((s) => s.trim()).filter(Boolean);
        entry.names = names[1] === "Only" ? list : [...entry.names, ...list];
      } else {
        entry.definition += line + "\n";
      }
    }
    const ids = new Set();
    const usedNames = new Set();
    for (const e of entries) {
      e.definition = e.definition.trim();
      if (!e.definition) throw new Error(`Glossary: "${e.term}" has no definition.`);
      if (!e.id || ids.has(e.id)) throw new Error(`Glossary: "${e.term}" has the same link as another term.`);
      ids.add(e.id);
      for (const n of e.names) {
        if (usedNames.has(n)) throw new Error(`Glossary: the name "${n}" is used twice.`);
        usedNames.add(n);
      }
    }
    const key = (e) => e.term.replace(/^[^\p{L}\p{N}]+/u, "");
    return entries.sort((a, b) => key(a).localeCompare(key(b), "en", { sensitivity: "base" }));
  }

  // ---------- Matching ----------

  const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Returns { inText(text) -> [{ entry, start, end }], inCode(code) -> entry or undefined }.
  // The longest name wins, so "combining mark" is found before "mark".
  // An added "s" also matches. A name with a capital letter must match exactly. Other names ignore case.
  function createMatcher(entries) {
    const code = new Map();
    const words = [];
    for (const entry of entries) {
      for (const name of entry.names) {
        if (isCode(name)) code.set(name.slice(1, -1), entry);
        else words.push({ name, entry, exact: name !== name.toLowerCase() });
      }
    }
    words.sort((a, b) => b.name.length - a.name.length);
    const pattern = words.map((w) => `(${escapeRegExp(w.name).replace(/\s+/g, "\\s+")}s?)`).join("|");
    const re = words.length ? new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${pattern})(?![\\p{L}\\p{N}_-])`, "giu") : null;

    function inText(text) {
      if (!re) return [];
      const found = [];
      re.lastIndex = 0;
      for (let m; (m = re.exec(text)); ) {
        const word = words[m.slice(1).findIndex((g) => g !== undefined)];
        const written = m[0].replace(/\s+/g, " ");
        if (word.exact && !written.startsWith(word.name)) {
          re.lastIndex = m.index + 1;
          continue;
        }
        found.push({ entry: word.entry, start: m.index, end: m.index + m[0].length });
      }
      return found;
    }
    return { inText, inCode: (text) => code.get(text) };
  }

  // The Markdown texts of a lesson in which terms are linked: the prose, the explanations of
  // multiple-choice answers, and the hints. Answers are buttons, so they have no links.
  function lessonTexts(lesson) {
    const texts = [];
    for (const step of lesson.steps) {
      for (const b of step.blocks) {
        if (b.type === "md") texts.push(b.text);
        else if (b.type === "choice") texts.push(...b.options.map((o) => o.why));
        else if (b.type === "exercise") texts.push(...b.hints);
      }
    }
    return texts;
  }

  // The glossary entries that a lesson uses, in the order of the glossary.
  function termsInLesson(lesson, entries) {
    const matcher = createMatcher(entries);
    const used = new Set();
    const visit = (token) => {
      if (["heading", "code", "link", "html"].includes(token.type)) return;
      if (token.type === "codespan") used.add(matcher.inCode(token.text));
      else if (token.type === "table") [token.header, ...token.rows].flat().forEach((c) => c.tokens.forEach(visit));
      else if (token.type === "list") token.items.forEach(visit);
      else if (token.tokens) token.tokens.forEach(visit);
      else if (token.type === "text") matcher.inText(token.text).forEach((f) => used.add(f.entry));
    };
    for (const text of lessonTexts(lesson)) marked.lexer(text).forEach(visit);
    return entries.filter((e) => used.has(e));
  }

  // ---------- Page ----------

  const SKIP = "a, button, pre, h1, h2, h3, h4, h5, h6";

  // Builds the glossary section in sectionEl and returns { link(el, seen) }.
  //   link(el, seen): turns the first use of each term in el into a link. "seen" is a Set that several
  //   calls can share, so that a term is linked once in a step and not once in each paragraph.
  function attach(sectionEl, entries) {
    const matcher = createMatcher(entries);
    const byHash = new Map(entries.map((e) => [`#glossary-${e.id}`, e]));

    function makeLink(entry, content) {
      const a = document.createElement("a");
      a.className = "term";
      a.href = `#glossary-${entry.id}`;
      a.append(content);
      return a;
    }

    function link(el, seen = new Set()) {
      const nodes = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const node of nodes) {
        const parent = node.parentElement;
        if (parent.closest(SKIP)) continue;
        const code = parent.closest("code");
        if (code) {
          const entry = matcher.inCode(code.textContent);
          if (entry && !seen.has(entry)) {
            seen.add(entry);
            const a = makeLink(entry, "");
            code.replaceWith(a);
            a.append(code);
          }
          continue;
        }
        const parts = [];
        let last = 0;
        for (const { entry, start, end } of matcher.inText(node.data)) {
          if (seen.has(entry)) continue;
          seen.add(entry);
          parts.push(node.data.slice(last, start), makeLink(entry, node.data.slice(start, end)));
          last = end;
        }
        if (parts.length) node.replaceWith(...parts, node.data.slice(last));
      }
    }

    // ----- Glossary section -----

    const heading = document.createElement("h2");
    heading.textContent = "Glossary";
    const intro = document.createElement("p");
    intro.className = "muted";
    intro.textContent = "The terms that this lesson uses. In the lesson, these terms have a dotted underline.";
    const list = document.createElement("dl");
    const items = new Map();
    for (const entry of entries) {
      const item = document.createElement("div");
      item.className = "glossary-entry";
      item.id = `glossary-${entry.id}`;
      const dt = document.createElement("dt");
      dt.innerHTML = marked.parseInline(entry.term);
      const dd = document.createElement("dd");
      dd.innerHTML = marked.parse(entry.definition);
      link(dd, new Set([entry]));
      item.append(dt, dd);
      list.append(item);
      items.set(entry, item);
    }
    sectionEl.replaceChildren(heading, intro, list);
    sectionEl.hidden = false;

    // The entry in the address (#glossary-...) is marked. The browser scrolls to it.
    function markEntry() {
      const current = byHash.get(decodeURIComponent(location.hash));
      items.forEach((item, entry) => item.classList.toggle("current", entry === current));
    }

    const back = document.createElement("button");
    back.className = "btn link small glossary-back";
    let origin = null;
    back.addEventListener("click", () => {
      // Remove the hash, so that a reload opens the current step and not the glossary.
      history.replaceState(null, "", location.pathname + location.search);
      markEntry();
      back.remove();
      origin.scrollIntoView({ block: "center" });
      origin.focus({ preventScroll: true });
      hide();
    });
    function offerWayBack(from, entry) {
      const step = from.closest(".step");
      if (!step) return; // a link between two glossary entries keeps the earlier way back
      origin = from;
      back.textContent = `↩ Back to step ${step.id.replace("step-", "")}`;
      items.get(entry).append(back);
    }
    window.addEventListener("hashchange", markEntry);

    // ----- Tooltip -----

    const tip = document.createElement("div");
    tip.className = "term-tip";
    tip.id = "term-tip";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.append(tip);
    let shownFor = null;
    let shownTop = 0;
    let timer = 0;

    function show(a) {
      clearTimeout(timer);
      if (shownFor === a) return;
      hide();
      shownFor = a;
      const entry = byHash.get(decodeURIComponent(a.hash));
      const name = document.createElement("div");
      name.className = "term-tip-name";
      name.innerHTML = marked.parseInline(entry.term);
      const body = document.createElement("div");
      body.innerHTML = marked.parse(entry.definition);
      const more = document.createElement("a");
      more.href = a.hash;
      more.textContent = "Open in the glossary";
      more.tabIndex = -1;
      more.addEventListener("click", () => follow(a));
      tip.replaceChildren(name, body, more);
      tip.hidden = false;
      a.setAttribute("aria-describedby", tip.id);

      // Below the term, or above it if there is no room below. A term can be split over two lines.
      const at = a.getClientRects()[0];
      shownTop = at.top;
      const margin = 8;
      const left = Math.max(margin, Math.min(at.left, document.documentElement.clientWidth - tip.offsetWidth - margin));
      const below = at.bottom + 4;
      const fits = below + tip.offsetHeight + margin <= window.innerHeight;
      tip.style.left = `${left}px`;
      tip.style.top = `${fits ? below : Math.max(margin, at.top - tip.offsetHeight - 4)}px`;
    }

    function hide() {
      clearTimeout(timer);
      if (!shownFor) return;
      shownFor.removeAttribute("aria-describedby");
      shownFor = null;
      tip.hidden = true;
    }
    // The delay leaves time to move the pointer from the term onto the tooltip.
    const hideSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(hide, 200);
    };

    function follow(a) {
      offerWayBack(a, byHash.get(decodeURIComponent(a.hash)));
      hide();
    }

    const termOf = (e) => (e.target instanceof Element ? e.target.closest("a.term") : null);
    let firstTap = false;
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch") return;
      const a = termOf(e);
      if (a) show(a);
      else if (tip.contains(e.target)) clearTimeout(timer);
      else if (shownFor) hideSoon();
    });
    document.addEventListener("pointerdown", (e) => {
      const a = termOf(e);
      // A touch screen has no hover: the first tap shows the tooltip, and the second tap opens the glossary.
      firstTap = e.pointerType === "touch" && !!a && shownFor !== a;
      if (!a && !tip.contains(e.target)) hide();
    });
    document.addEventListener("click", (e) => {
      const a = termOf(e);
      if (!a) return;
      if (firstTap) {
        firstTap = false;
        e.preventDefault();
        show(a);
      } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        follow(a);
      }
    });
    document.addEventListener("focusin", (e) => {
      const a = termOf(e);
      if (a && a.matches(":focus-visible")) show(a);
    });
    document.addEventListener("focusout", (e) => {
      if (termOf(e) && !tip.contains(e.relatedTarget)) hideSoon();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hide();
    });
    // A scroll event can also come from a scroll that ended before the tooltip opened, so compare positions.
    window.addEventListener("scroll", () => shownFor && shownFor.getClientRects()[0].top !== shownTop && hide(), { passive: true });
    window.addEventListener("resize", hide);

    markEntry();
    return { link };
  }

  const api = { parseGlossary, createMatcher, lessonTexts, termsInLesson, attach };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Glossary = api;
})(typeof self !== "undefined" ? self : this);
