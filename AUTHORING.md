# Writing a lesson

A lesson is one Markdown file in `lessons/<course>/`. To add a lesson:

1. Write the file, for example `lessons/rdflib/02-looking-up-triples.md`.
2. Add an entry for it to `lessons/catalog.json`. The `id` is the path without `lessons/` and without `.md`.
3. Run `node tools/check-lessons.mjs`. It checks that every solution passes its tests and that every starter code fails them.
4. Push to `main`. The GitHub Action checks the lessons again and publishes the site.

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

A code block with any other info string, for example ```` ```python ````, is shown as code that cannot be run.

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

## Writing style

Use plain words and short sentences. Describe what the code does in literal terms. Do not use metaphors.
