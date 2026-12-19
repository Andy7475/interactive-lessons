// The languages that lessons can show in code blocks and editors.
// To add a language: add its CodeMirror mode file to vendor/codemirror/, load it in lesson.html,
// and add an entry here. The key is the word after ``` in a lesson file.

(function (root) {
  "use strict";

  const LANGUAGES = {
    python: { mode: "python", label: "Python" },
    turtle: { mode: "text/turtle", label: "Turtle" },
    sparql: { mode: "application/sparql-query", label: "SPARQL" },
    sql: { mode: "text/x-sqlite", label: "SQL" },
    yaml: { mode: "yaml", label: "YAML" },
  };
  const ALIASES = { py: "python", ttl: "turtle", rq: "sparql", yml: "yaml" };

  // Returns { mode, label } for a language name. An unknown name gives plain text with no highlighting.
  function language(name) {
    const key = ALIASES[name] || name;
    return LANGUAGES[key] || { mode: null, label: name ? name.toUpperCase() : "Text" };
  }

  root.Languages = { language };
})(typeof self !== "undefined" ? self : this);
