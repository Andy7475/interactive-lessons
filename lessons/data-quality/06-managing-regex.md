---
title: Managing regular expressions
description: Keep patterns in one YAML file, how names are replaced, quoting rules for patterns in YAML, and checks for a patterns file.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
from tables import print_table
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
import os, re, tempfile
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_colwidth", 70)
import yaml
from gchq_data_quality import DataQualityConfig, ValuesMatchRegex

def write(path, text):
    with open(path, "w") as f:
        f.write(text)

def make_contacts():
    return pd.DataFrame({
        "email": ["ann@example.com", "bob@example", "cat@example.org", None],
        "surname": ["O'Brien", "Smith", "Lee-Jones", "smith2"],
        "phone": ["01632 960001", "01632-960002", "01632 960003", "1632 96000"],
    })

contacts = make_contacts()

RULES = r"""
rules:
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL_REGEX
  - field: phone
    function: values_match_regex
    regex_pattern: PHONE_REGEX
"""
```

## One file for all patterns

Every code cell in this lesson runs these lines first:

```python
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
import os, re, tempfile
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_colwidth", 70)
import yaml
from gchq_data_quality import DataQualityConfig, ValuesMatchRegex

def write(path, text):
    with open(path, "w") as f:
        f.write(text)

def make_contacts():
    return pd.DataFrame({
        "email": ["ann@example.com", "bob@example", "cat@example.org", None],
        "surname": ["O'Brien", "Smith", "Lee-Jones", "smith2"],
        "phone": ["01632 960001", "01632-960002", "01632 960003", "1632 96000"],
    })

contacts = make_contacts()

RULES = r"""
rules:
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL_REGEX
  - field: phone
    function: values_match_regex
    regex_pattern: PHONE_REGEX
"""
```

`RULES` holds the text of a rules file. The exercises later in this lesson use it. In this step, the same rules are in the box `rules.yaml`.

An email pattern can appear in 20 rules across 5 rules files. If the pattern changes, you must change 20 lines. Instead, you can keep each pattern once, in a separate YAML file, under a name. This is the file `patterns.yaml`:

```yaml file=patterns.yaml
EMAIL_REGEX: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
PHONE_REGEX: '^\d{5} \d{6}$'
```

In the rules file, `regex_pattern` holds the name:

```yaml file=rules.yaml
rules:
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL_REGEX
  - field: phone
    function: values_match_regex
    regex_pattern: PHONE_REGEX
```

`from_yaml(..., regex_yaml_path=...)` replaces each name with its pattern. When you run code in this step, the page saves both boxes as files.

```python example
without = DataQualityConfig.from_yaml("rules.yaml")
print("without the patterns file:", without.rules[0].regex_pattern)

config = DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
print("with the patterns file:   ", config.rules[0].regex_pattern)
print_table(config.execute(contacts).to_dataframe()[["field", "pass_rate", "records_failed_sample"]])
```

---

## How the replacement works

The package documentation calls the replacement a "dumb" find-and-replace. In the source code, for each `values_match_regex` rule, the package checks one thing: is the **whole** value of `regex_pattern` a key in the patterns file? If yes, the value is replaced with the pattern. If no, the value is not changed.

A rule has `regex_pattern: '^EMAIL_REGEX$'`. The patterns file has the key `EMAIL_REGEX`. What pattern does the rule use?

```choice
- `^` + the email pattern + `$`
  : The package does not search inside the value. It compares the whole value with each key.
+ `^EMAIL_REGEX$`, unchanged
  : `'^EMAIL_REGEX$'` is not a key in the file, so it is not replaced. The rule then checks for the literal text `EMAIL_REGEX`, and every email fails.
- It raises an error, because `^EMAIL_REGEX$` is not a name in the file
  : The package does not report a value that is not a key. It leaves the value unchanged.
```

---

## A name that is not in the file

A name that is not in the patterns file stays as it is, with no error and no warning. The rule then uses the name as a regular expression.

The rules file is the same as in the first step. In this patterns file, the second name is `PHONE`:

```yaml file=patterns.yaml
EMAIL_REGEX: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
PHONE: '^\d{5} \d{6}$'
```

```yaml file=rules.yaml readonly
rules:
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL_REGEX
  - field: phone
    function: values_match_regex
    regex_pattern: PHONE_REGEX
```

```python example
config = DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
for rule in config.rules:
    print(rule.field, repr(rule.regex_pattern))
print_table(config.execute(contacts).to_dataframe()[["field", "pass_rate"]])
```

The patterns file has `PHONE`, but the rule uses `PHONE_REGEX`. The phone rule checks for the text `PHONE_REGEX`, so every phone number fails. The same happens if the case is different: `email_regex` does not match `EMAIL_REGEX`.

---

## Exercise: find names that are not in the patterns file

Finish `missing_names(rules_text, patterns_text)`. It returns a sorted list of the names used as `regex_pattern` that are not keys in the patterns file.

A **name** is a value made only of capital letters, digits and underscores, such as `EMAIL_REGEX`. Ignore other values: they are patterns written directly in the rule.

```python exercise
NAME = re.compile(r"^[A-Z0-9_]+$")

def missing_names(rules_text, patterns_text):
    rules = yaml.safe_load(rules_text)["rules"]
    patterns = yaml.safe_load(patterns_text)
    names = []
    for rule in rules:
        value = rule.get("regex_pattern")
        if value and NAME.match(value):
            names.append(value)
    return sorted(names)

PATTERNS = r"""
EMAIL_REGEX: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
PHONE: '^\d{5} \d{6}$'
"""
print(missing_names(RULES, PATTERNS))
```

```python tests
P = "EMAIL_REGEX: 'x'\nPHONE: 'y'\n"

def test_example():
    "PHONE_REGEX is missing"
    assert missing_names(RULES, P) == ["PHONE_REGEX"], f"Got {missing_names(RULES, P)}. Expected ['PHONE_REGEX']."

def test_ignores_patterns():
    "patterns written in the rule are ignored"
    rules = "rules:\n  - field: a\n    function: values_match_regex\n    regex_pattern: '^\\d+$'\n"
    assert missing_names(rules, P) == [], f"Got {missing_names(rules, P)}. Expected []."

def test_other_rules():
    "rules without regex_pattern are ignored"
    rules = "rules:\n  - field: a\n    function: values_are_unique\n  - field: b\n    function: values_match_regex\n    regex_pattern: ZIP\n  - field: c\n    function: values_match_regex\n    regex_pattern: AREA\n"
    assert missing_names(rules, P) == ["AREA", "ZIP"], f"Got {missing_names(rules, P)}. Expected ['AREA', 'ZIP']."

def test_all_present():
    "no names are missing"
    rules = "rules:\n  - field: a\n    function: values_match_regex\n    regex_pattern: PHONE\n"
    assert missing_names(rules, P) == [], f"Got {missing_names(rules, P)}. Expected []."
```

```hint
The function collects every name. It does not yet compare the names with the keys in `patterns`.
```

```hint
Add a condition: `value not in patterns`.
```

```python solution
NAME = re.compile(r"^[A-Z0-9_]+$")

def missing_names(rules_text, patterns_text):
    rules = yaml.safe_load(rules_text)["rules"]
    patterns = yaml.safe_load(patterns_text)
    names = []
    for rule in rules:
        value = rule.get("regex_pattern")
        if value and NAME.match(value) and value not in patterns:
            names.append(value)
    return sorted(names)

PATTERNS = r"""
EMAIL_REGEX: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
PHONE: '^\d{5} \d{6}$'
"""
print(missing_names(RULES, PATTERNS))
```

---

## Writing a pattern in YAML

Regular expressions use characters that also mean something in YAML: `\`, `'`, `"`, `:`, `#`, `[` and `{`. The form of the YAML string decides which characters YAML changes.

| Form | Example | Result |
|---|---|---|
| single quotes | `'\d{4}'` | YAML keeps every backslash. Write a `'` in the pattern as `''`. |
| double quotes | `"\\d{4}"` | YAML reads `\` as an escape. `"\d{4}"` raises an error, so you must write `\\`. |
| no quotes | `\d{4}` | works for some patterns. Fails or changes the pattern if it starts with `[` or `{`, contains a colon followed by a space, or contains a space followed by `#`. |
| block `\|-` | see below | YAML keeps the text exactly, with no final newline. |

The package documentation recommends single quotes. Use them unless the pattern has many `'` characters.

The YAML boxes in these lessons save the text exactly as you see it. When YAML is in a Python string instead, use a raw string (`r"""..."""`), so that Python does not change the backslashes.

---

## Predict: which lines give `\d{4}-\d{2}`?

Each line below is loaded on its own:

```yaml
A: '\d{4}-\d{2}'
B: "\d{4}-\d{2}"
C: "\\d{4}-\\d{2}"
```

Which lines load as the pattern `\d{4}-\d{2}`?

```choice
- A only
  : C also works. In double quotes, `\\` becomes one backslash.
+ A and C
  : In single quotes, YAML keeps `\d`. In double quotes, `\\` becomes `\`. B raises an error, because `\d` is not a valid escape sequence in double quotes.
- A, B and C
  : In double quotes, YAML reads `\d` as an escape sequence, and `\d` is not a valid one. B raises an error.
```

The example also shows a pattern with an apostrophe. In single quotes, `'don't'` raises an error, because the `'` in `don't` ends the string. Write it as `'don''t'`.

```python example
for line in [r"A: '\d{4}-\d{2}'", r'B: "\d{4}-\d{2}"', r'C: "\\d{4}-\\d{2}"', "D: 'don't'", "D: 'don''t'"]:
    try:
        print(f"{line:22} -> {yaml.safe_load(line)}")
    except yaml.YAMLError as e:
        print(f"{line:22} -> {type(e).__name__}")
```

---

## A pattern without quotes can change silently

In YAML, a space followed by `#` starts a comment. Without quotes, YAML removes the rest of the line with no error.

```python example
print(yaml.safe_load(r"TAGGED: ^\w+ #\w+$"))
print(yaml.safe_load(r"TAGGED: '^\w+ #\w+$'"))
```

The first pattern loses ` #\w+$`. It then has no `$`, so it accepts values with any text after the first word.

---

## The block form and the final newline

For a long pattern, YAML has a block form. You write `|` and put the text on the next line, indented. No quotes are needed.

The package documentation shows this example:

```yaml
regex_pattern: |
  ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$
```

`|` keeps the newline at the end of the block. So the pattern is `...{2,}$` followed by a newline character.

What pass rate does this rule give for `["john@example.com", "x@y.org"]`?

```choice
- 1.0, because both are valid email addresses
  : The pattern ends with a newline character after `$`. The values do not contain a newline.
+ 0.0
  : After `$`, the pattern requires a newline character. The values have no newline, so no value matches. In version 1.2.2 the documentation example fails every value.
- 1.0, because `str.match` ignores the end of the pattern
  : `str.match` allows extra text in the **value** after the match. Every part of the **pattern** must still match.
```

```yaml file=block.yaml
rules:
  - field: email
    function: values_match_regex
    regex_pattern: |
      ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$
```

```python example
rule = DataQualityConfig.from_yaml("block.yaml").rules[0]
print(repr(rule.regex_pattern))
print(rule.evaluate(pd.DataFrame({"email": ["john@example.com", "x@y.org"]})).pass_rate)
```

Use `|-` instead. The `-` removes the final newline.

---

## Exercise: fix the patterns file

The rules file uses three names: `EMAIL_REGEX`, `SURNAME_REGEX` and `PHONE_REGEX`.

1. Fix `EMAIL_REGEX`, so that `bob@example` is the only email that fails.
2. Add `SURNAME_REGEX` with the pattern `^[A-Za-z' -]+$` (letters, apostrophe, space and hyphen). Use single quotes.

```yaml file=rules.yaml readonly
rules:
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL_REGEX
  - field: surname
    function: values_match_regex
    regex_pattern: SURNAME_REGEX
  - field: phone
    function: values_match_regex
    regex_pattern: PHONE_REGEX
```

```yaml exercise file=patterns.yaml
EMAIL_REGEX: |
  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
PHONE_REGEX: '^\d{5} \d{6}$'
```

```python run
config = DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
print_table(config.execute(contacts).to_dataframe()[["field", "pass_rate", "records_failed_sample"]])
```

```python tests
def _results():
    c = DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
    return c.execute(make_contacts()).results

def test_email():
    "only bob@example fails the email rule"
    r = _results()[0]
    assert r.records_failed_sample == [{"email": "bob@example"}], f"The failed emails are {r.records_failed_sample}."

def test_surname_pattern():
    "SURNAME_REGEX is in the file"
    p = yaml.safe_load(open("patterns.yaml").read())
    assert "SURNAME_REGEX" in p, "The patterns file has no key SURNAME_REGEX."
    assert p["SURNAME_REGEX"] == "^[A-Za-z' -]+$", f"SURNAME_REGEX is {p['SURNAME_REGEX']!r}. Expected \"^[A-Za-z' -]+$\"."

def test_surname():
    "only smith2 fails the surname rule"
    r = _results()[1]
    assert r.records_failed_sample == [{"surname": "smith2"}], f"The failed surnames are {r.records_failed_sample}."
```

```hint
For the email pattern, change `|` to `|-`, or put the pattern on one line in single quotes.
```

```hint
Inside single quotes, write the apostrophe as two apostrophes: `SURNAME_REGEX: '^[A-Za-z'' -]+$'`.
```

```yaml solution
EMAIL_REGEX: |-
  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
SURNAME_REGEX: '^[A-Za-z'' -]+$'
PHONE_REGEX: '^\d{5} \d{6}$'
```

---

## Errors at load time and at run time

The package checks the patterns file when it loads it:

- The file must be a mapping of names to values. A list raises `ValueError`.
- Every value must be a string. `ZIP: 12345` loads as an integer and raises `ValueError`.

It does **not** check that a pattern is a valid regular expression. An invalid pattern, such as `'[a-z'`, raises an error only when the rule runs.

The first part of the example loads a patterns file with an integer value. The second part loads an invalid pattern, which raises an error only when the rule runs. The example writes the four small files with `write`, because it needs two versions of each file.

```python example
write("rules.yaml", "rules:\n  - field: email\n    function: values_match_regex\n    regex_pattern: ZIP\n")
write("patterns.yaml", "ZIP: 12345\n")
try:
    DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
except ValueError as e:
    print("error when the file loads:", e)

write("rules.yaml", "rules:\n  - field: email\n    function: values_match_regex\n    regex_pattern: BAD\n")
write("patterns.yaml", "BAD: '[a-z'\n")
config = DataQualityConfig.from_yaml("rules.yaml", regex_yaml_path="patterns.yaml")
print("loaded:", config.rules[0].regex_pattern)
try:
    config.execute(contacts)
except re.error as e:
    print("error when the rule runs:", e)
```

A scheduled job that loads the files in the morning and runs the rules later finds the error late. Check the patterns when you change the file.

---

## Scenario: every email fails after an edit

Email validity has been about 0.97 for every dataset for a year. After a colleague edits `patterns.yaml`, it is 0.0 for every dataset. The change was:

```diff
-EMAIL_REGEX: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
+EMAIL_REGEX: |
+  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
```

What do you do?

```choice
- Find out which supplier started to send bad email addresses
  : All datasets changed to 0.0 at the same time as the file changed. The cause is the file, not the data.
- Remove `$` from the pattern
  : The pattern would then end with a newline character, and still fail every value. Also, without `$`, values with extra text would pass.
+ Change `|` to `|-`, or go back to the single-quoted line, and add a check that runs on each change of the file
  : `|` adds a newline character to the end of the pattern. The data did not change. A check such as the next exercise finds this before the rules run.
```

---

## Puzzle: check a patterns file

Finish `check_patterns(text)`. It loads a patterns file and returns a dictionary with one entry for each bad pattern: the name, and one of these problems:

- `"not a string"`: the value is not a string
- `"ends with a newline"`: the value ends with `\n`
- `"invalid"`: `re.compile` raises `re.error`

Check in this order, and report only the first problem for each name. Names with no problem are not in the dictionary.

```python exercise
def check_patterns(text):
    patterns = yaml.safe_load(text)
    problems = {}
    for name, value in patterns.items():
        try:
            re.compile(value)
        except (re.error, TypeError):
            problems[name] = "invalid"
    return problems

TEXT = r"""
EMAIL_REGEX: |
  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
ZIP: 12345
OPEN: '[a-z'
PHONE: '^\d{5} \d{6}$'
"""
print(check_patterns(TEXT))
```

```python tests
TEXT_T = "EMAIL_REGEX: |\n  ^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$\nZIP: 12345\nOPEN: '[a-z'\nPHONE: '^\\d{5} \\d{6}$'\n"

def test_all():
    "four patterns give three problems"
    got = check_patterns(TEXT_T)
    expected = {"EMAIL_REGEX": "ends with a newline", "ZIP": "not a string", "OPEN": "invalid"}
    assert got == expected, f"Got {got}. Expected {expected}."

def test_good_file():
    "a good file gives {}"
    got = check_patterns("A: '^\\d+$'\nB: |-\n  ^x$\n")
    assert got == {}, f"Got {got}. Expected {{}}."

def test_newline_before_invalid():
    "a value with both problems reports the newline"
    got = check_patterns("A: |\n  [a-z\n")
    assert got == {"A": "ends with a newline"}, f"Got {got}. Expected {{'A': 'ends with a newline'}}."
```

```hint
The starter reports `ZIP` as invalid and does not see the newline. Check the type and the newline before you compile.
```

```hint
Use `isinstance(value, str)` and `value.endswith("\n")`, then `continue` to the next name after you record a problem.
```

```python solution
def check_patterns(text):
    patterns = yaml.safe_load(text)
    problems = {}
    for name, value in patterns.items():
        if not isinstance(value, str):
            problems[name] = "not a string"
            continue
        if value.endswith("\n"):
            problems[name] = "ends with a newline"
            continue
        try:
            re.compile(value)
        except re.error:
            problems[name] = "invalid"
    return problems

TEXT = r"""
EMAIL_REGEX: |
  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
ZIP: 12345
OPEN: '[a-z'
PHONE: '^\d{5} \d{6}$'
"""
print(check_patterns(TEXT))
```

---

## Recap

- Keep each pattern once, under a name, in a patterns file. Load it with `from_yaml(rules, regex_yaml_path=patterns)`.
- A `regex_pattern` value is replaced only if the whole value is a key in the file. Case matters.
- A name that is not in the file stays unchanged, with no warning, and the rule fails every value. Check names when files change.
- In YAML, write patterns in single quotes, and write `'` as `''`. In double quotes, write `\\` for `\`.
- Without quotes, a space followed by `#` starts a comment and removes the rest of the pattern.
- `|` adds a newline character to the end of the pattern. Use `|-`.
- The package does not check that a pattern is valid until the rule runs.

The last lesson is about reading results over time.
