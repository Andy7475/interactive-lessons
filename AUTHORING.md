# Writing a lesson

A lesson is one Markdown file in `lessons/<course>/`. To add a lesson:

1. Write the file, for example `lessons/rdflib/02-looking-up-triples.md`.
2. Add an entry for it to `lessons/catalog.json`. The `id` is the path without `lessons/` and without `.md`. A new course also needs its own entry in `courses`, with an `id` (the course folder name), a `title` and a `description`. The home page builds its contents list from these entries and links each one to `#<course id>`, so check that the new course appears in the contents list and that its link scrolls to it.
3. Add the lesson's terms to the course glossary, `lessons/<course>/glossary.md`, and run `node tools/check-glossary.mjs`. See [Glossary](#glossary).
4. Run `node tools/check-lessons.mjs`. It checks that every solution passes its tests and that every starter code fails them. Each run uses a new temporary folder that contains only the lesson files and the step's file blocks, as in the browser.
5. Push to `main`. The GitHub Action checks the lessons again and publishes the site.

## File structure

````markdown
---
title: Graphs, terms and namespaces
description: One line for the lesson list.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
from rdflib import Graph
```

## First step

Text...

---

## Second step

Text...
````

### Front matter

| Key | Meaning |
|---|---|
| `title` | The lesson title. |
| `description` | One line. |
| `packages` | Comma-separated. A name such as `numpy` loads that package from the Pyodide distribution. A path to a `.whl` file loads that wheel from this site. A wheel loaded by path does not load its dependencies, so list them too. |
| `files` | Comma-separated paths, relative to the lesson file. Each file is copied into Python's working folder, so code can open it by its file name. |
| `font-toggle` | Optional. `flags` adds a button next to each example that switches the page between the system emoji font and the bundled flag web font (`vendor/fonts/TwemojiCountryFlags.woff2`). The choice is saved in the browser. |

### Steps

A line that contains only `---` starts a new step. The learner sees one step at a time. A step that has a question or an exercise must be answered or skipped before the next step appears.

### Setup code

A `python setup` block before the first step runs before every code cell in the lesson. Use it for imports. The learner does not see it, so show the same lines in the first step.

A `python setup` block inside a step runs after the lesson setup, for the cells in that step only.

## Block types

### Text and tables

Normal Markdown.

### Diagram

````markdown
```mermaid
flowchart LR
    ada((uni:ada)) -- rdf:type --> prof((uni:Professor))
```
````

Any [Mermaid](https://mermaid.js.org/) diagram type works.

### Example code

````markdown
```python example
print(len(g))
```
````

The learner can edit and run it. It does not need an answer.

### Static code

A code block with any other info string, for example ```` ```python ```` or ```` ```turtle ````, is shown as code that cannot be run. It is highlighted if its language is in `js/languages.js`: `python`, `turtle` (or `ttl`), `sparql` (or `rq`), `sql` and `yaml` (or `yml`).

### Editable file

````markdown
```turtle file=mapping.ttl
@prefix ex: <http://example.com/ns#> .
...
```
````

A code block with `file=<name>` is a file that the learner can edit, with syntax highlighting. Before each run in the same step (an example, an exercise's Run or Check), the page writes the current text of the box to the working folder with that name. After the run, the file is removed again, or the earlier version is put back, so a file from one step is not left for a later step. Use this for data and configuration that the lesson is about (Turtle, SQL, YAML), instead of Python strings.

- Add `readonly` to show a file that the learner must not change: ```` ```turtle file=shapes.ttl readonly ````.
- The name is a relative path. Two blocks in one step cannot use the same name.
- A file block can have the same name as a lesson file from the front matter. In that step, the block replaces the lesson file.

### File exercise

An exercise can ask the learner to change a file instead of Python code:

````markdown
```turtle exercise file=shapes.ttl
(starter text of the file)
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
print(text)
```

```python tests
def test_results():
    "the report has one result"
    ...
```

```turtle solution
(solution text of the file)
```
````

- `run` is the Python code that **Run** and **Check** execute after writing the files. The page shows it under the editor. It is optional, and not allowed when the exercise has a Python part.
- The tests read the file, for example by calling the same functions as `run`.
- The other file blocks of the step are also written, so an exercise can use a data file from the same step.

Exercise blocks that follow each other before the `tests` block are parts of **one** exercise. Each part has its own editor. A part is a file (`file=`) or Python code (no `file=`, at most one). Give one `solution` block for each part, with the same `file=`:

````markdown
```turtle exercise file=mapping.ttl
...
```

```turtle exercise file=shapes.ttl
...
```

```python tests report
...
```

```turtle solution file=mapping.ttl
...
```

```turtle solution file=shapes.ttl
...
```
````

**Reset**, **Show solution** and **Copy the solution into the editor** work on all parts together.

### Adding a language

1. Copy the CodeMirror 5 mode file into `vendor/codemirror/` (same version as `codemirror.js`) and load it in `lesson.html`.
2. Add an entry to `js/languages.js`: the word used after ```` ``` ```` in lesson files, the CodeMirror mode and a label.

### Multiple choice

````markdown
```choice
- A wrong answer
  : The explanation shown when the learner picks this answer.
+ The correct answer
  : The explanation shown when the learner picks this answer.
```
````

`+` marks the correct answer. Use exactly one. Each answer and explanation can contain inline Markdown such as `` `code` ``. Write the question as text above the block.

A lesson can have only text and questions. The page does not load Python for a lesson that has no `python example` block and no exercise.

### Code exercise

````markdown
```python exercise
credits = Literal("20")
```

```python tests
def test_datatype():
    "credits has datatype xsd:integer"
    assert credits.datatype == XSD.integer, f"The datatype is {credits.datatype}. It must be xsd:integer."
```

```hint
First hint. Shown when the learner presses "Show a hint" after a failed check.
```

```hint
Second hint.
```

```python solution
credits = Literal(20)
```
````

- `exercise` is the starter code that the learner changes.
- `tests` runs after the learner's code, in the same namespace. Each function whose name starts with `test_` is one check. The checks run in the order they are written. The page shows only the first failing check: its docstring as the title, and the assertion message as the explanation. Write the assertion message so that it says what is wrong and what is expected.
- `hint` blocks are optional. They are shown one at a time.
- `solution` is shown after two failed checks.

### Capstone exercise

A capstone is a larger exercise at the end of a course that uses ideas from most of its lessons. Write it as a code exercise, with `report` after `tests`:

````markdown
```python tests report
def test_1_complete():
    "1. order_id complete: 7/8"
    ...
```
````

With `report`:

- Every check runs, not only the checks before the first failure. The page lists each check with ✓ or ✗ and shows the message of each failed check, and a line such as "12 of 17 checks passed".
- The learner can press **Show the checks** to read the test code.
- **Show solution** appears after three failed checks instead of two.

Guidelines for a capstone lesson (see `lessons/*/NN-capstone.md`):

- Step 1 states the task and the data, with a diagram. Step 2 shows the setup and explains how the checks work. Step 3 lists numbered requirements, and the exercise. Then a table that maps each check to its lesson, a scenario, and a recap.
- The starter code is a first version that has the mistakes the lessons described, not empty functions, so the first Check shows useful messages.
- Number the checks to match the requirements, and write each message so that it shows what was found, what was expected, and the setting or function to change.
- One mistake should fail as few checks as possible. Catch errors in a helper and give a short message, instead of the same long error under every check.

Rules for tests:

- Tests must give the same result every time. Do not depend on the order of items from a set or from an rdflib graph. Compare sets or sorted lists.
- If a test needs fresh data, create it in the test function. The learner's code can change shared variables.
- The starter code must fail at least one test. `check-lessons.mjs` reports a starter that passes.

## Printing tables

Do not print tables with `print(dataframe)` or with padded columns. The page wraps long lines, so the columns stop lining up. Use `print_table` from `py/tables.py`. Every lesson can import it:

```python
from tables import print_table

print_table([[1, "Ada"], [2, None]], columns=["id", "name"], none="NULL")
print_table(df)                      # a pandas DataFrame; the index is left out
print_table([{"id": 1, "name": "Ada"}])  # dicts: the keys are the column names
```

`print_table` prints a Markdown table. The page shows each Markdown table in the output as an HTML table (`js/output-tables.js`). Text printed before and after the table stays as text. Put the import in the lesson's `python setup` block, and say once in the course's first lesson that `print_table` is a helper of this site. A course helper that prints rows, such as `show_table` in `lessons/r2rml-shacl/r2rml.py`, should call `print_table`.

## Interactive pictures

A lesson can show an interactive picture as the output of a code cell. Python prints the data, and a JavaScript function draws it. Add a picture only where it shows something that text or a table does not show.

`show_mapping` in `lessons/r2rml-shacl/r2rml.py` draws an R2RML mapping: the table rows, and the subject, predicate and object that each row gives, with lines from the cells. It reads the mapping file that the learner edits, so the picture changes with the mapping:

```python
show_mapping("mapping.ttl", "company.sql")
show_mapping("mapping.ttl", "company.sql", first="EmployeeMap")  # the triples map to show first
```

To add another kind of picture:

1. Print three lines from Python: ```` ```visual <kind> ````, the data as one line of JSON, and ```` ``` ````.
2. Write a JavaScript file that calls `OutputVisuals.register("<kind>", draw)`. `draw(data)` returns an HTML element. Add text with text nodes, not `innerHTML`, because the data can contain text that the learner wrote.
3. Load the file in `lesson.html`, after `js/output-visuals.js`.

When you add a block to a published lesson, put it after the step's existing editors, and do not insert a new step before existing ones. Saved progress and code are stored by step number and block number.

## Glossary

Each course has one glossary file, `lessons/<course>/glossary.md`. The page finds the terms in the lesson text and makes them links with a dotted underline. Do not mark terms in the lesson files.

- The pointer over a term, or keyboard focus on it, shows the definition in a tooltip. On a touch screen, the first tap shows it.
- A click on the term, or a second tap, goes to its entry in the **Glossary** section below the steps. A button in the entry goes back to the step. The link **Glossary** at the top of the page goes to the start of the section.

````markdown
# Glossary

## code point
The number that Unicode gives to one character. It is written as `U+` and hexadecimal digits.

## zero width joiner
Also: ZWJ
The invisible code point `U+200D`.

## `sys.path`
The list of folders that Python searches, in order, when it imports a module.

## script
Only: scripts, one script, any script
A set of letters and signs used to write one or more languages.
````

- `## <term>` starts an entry. The text below it is the definition, in Markdown. The order in the file does not matter: the page sorts the entries.
- `Also:` lists more names for the term, separated by commas. `Only:` gives the names to find **instead of** the term itself. Use `Only:` when the word also has another meaning in the course, for example "record" as a noun and as a verb.
- A name with an added `s` is found too. Write other plurals under `Also:`.
- Upper and lower case are ignored, except for a name that contains a capital letter, such as `ASCII` or `NULL`.
- A name in backticks matches only inline code with exactly that text. A name without backticks matches only normal text.
- A term is linked at its first use in the prose of each step, in explanations of answers and in hints. It is not linked in headings, code or answer buttons.
- A lesson shows only the entries that its text uses.

Guidelines:

- Aim for 5 to 30 terms in each lesson, depending on the lesson. Choose the words that are specific to the subject. Assume that the reader has general programming knowledge: do not define words such as "function", "file" or "list".
- Write one to three short, literal sentences for each term, and an example where it helps. The first sentence must make sense without the rest of the lesson. Do not define a term only with other terms that the reader may not know.
- Do not write the answer to a question of the lesson in a definition. The learner can read the glossary before the question.
- When you add a lesson to a course, add its new terms to the glossary.

Run `node tools/check-glossary.mjs`. It fails if a course has no glossary, if a lesson has fewer than 5 or more than 30 terms, or if no lesson uses a term. With a course name, `node tools/check-glossary.mjs unicode`, it also prints every place where it finds each term. Read this list, to see words that are found with the wrong meaning.

## Writing style

Use plain words and short sentences. Describe what the code does in literal terms. Do not use metaphors.
