# Interactive lessons

Short lessons with multiple-choice questions and small Python exercises. Each exercise is checked by hidden unit tests. Python runs in the browser with [Pyodide](https://pyodide.org/), so the site needs no server.

Progress and your code are saved in the browser's local storage. They are not sent anywhere.

## Courses

- **rdflib: RDF graphs in Python.** Load, query, change and iterate through RDF graphs and OWL ontologies.
- **gchq-data-quality: measuring data quality.** Measure pandas DataFrames with rules for the six data quality dimensions, load rules from YAML files, and manage regular expressions in one file.
- **Python imports, paths and pytest.** What Python does when it imports a module, the working folder, relative imports, project layout, and how pytest finds your code.
- **R2RML and SHACL: from tables to checked RDF.** Map relational tables to RDF with R2RML, check the RDF with SHACL shapes, and read validation reports. The mapping and shapes files are edited in boxes with syntax highlighting.
- **Unicode, character encodings and text in many languages.** Bits, bytes and code points, UTF-8 and UTF-16, decoding errors and mojibake, the `unicodedata` module, emoji and grapheme clusters, and regular expressions for any language.
- **Etymology: the history of words.** How to read an etymological dictionary, how words are borrowed and how they change, and how to test a story about a word's origin. Questions only, no code.

## Swedish lessons

The `swedish/` folder has the Swedish Trainer, a separate page with its own lesson format. A lesson is one JSON file. See [swedish/AUTHORING.md](swedish/AUTHORING.md).

## How it works

| Part | File |
|---|---|
| Lesson list | `index.html`, `lessons/catalog.json` |
| Lesson page | `lesson.html`, `js/lesson-app.js` |
| Lesson file parser | `js/lesson-parser.js` (tests: `node --test tools/test-parser.mjs`) |
| Tables in output | `py/tables.py` prints Markdown tables; `js/output-tables.js` shows them as HTML tables (tests: `node --test tools/test-output-tables.mjs`) |
| Pictures in output | `js/output-visuals.js` finds them; `js/mapping-view.js` draws an R2RML mapping (tests: `node --test tools/test-output-visuals.mjs`) |
| Languages for highlighting | `js/languages.js` |
| Python worker (Pyodide) | `js/python-runner.js`, `js/py-worker.js` |
| Code that runs learner code and tests | `py/harness.py` |
| Glossary | `lessons/<course>/glossary.md`; `js/glossary.js` links the terms and shows the tooltips (tests: `node --test tools/test-glossary.mjs`, checker: `tools/check-glossary.mjs`) |
| Lesson checker | `tools/check-lessons.mjs` |

Python runs in a Web Worker. If code runs for more than 10 seconds, the page stops the worker and starts a new one.

Pyodide is loaded from the jsDelivr CDN. Markdown, CodeMirror and Mermaid are in `vendor/`. Python wheels that are not in the Pyodide distribution are in `wheels/`.

## Writing lessons

See [AUTHORING.md](AUTHORING.md).

## Running locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

To check all lessons with local Python:

```bash
pip install -r requirements.txt
node tools/check-lessons.mjs
node tools/check-glossary.mjs
node --test tools/test-parser.mjs tools/test-output-tables.mjs tools/test-output-visuals.mjs tools/test-glossary.mjs
python -m pytest tools/tests
```

`tools/tests` tests helper code that lessons load, such as the R2RML processor in `lessons/r2rml-shacl/r2rml.py`.

## Publishing

The GitHub Action in `.github/workflows/site.yml` checks the lessons on every push and pull request. On a push to `main`, it also publishes the site to GitHub Pages. In the repository settings, under **Pages**, the source must be **GitHub Actions**.
