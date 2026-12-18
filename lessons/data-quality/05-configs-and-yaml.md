---
title: Reports and YAML config files
description: Run many rules with DataQualityConfig, read the report, and write the rules in YAML files.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
from datetime import datetime
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)
pd.set_option("display.max_colwidth", 70)
from gchq_data_quality import (
    DataQualityConfig, DataQualityReport,
    ValuesAreUnique, ValuesAreComplete, ValuesMatchList, ValuesMatchRegex,
)

def make_members():
    return pd.DataFrame({
        "id": [1, 2, 3, 3, 5],
        "name": ["John", "Jane", "Dave", None, "Missing"],
        "age": [30, 25, 102, 15, -5],
        "email": ["john@example.com", "jane@example.com", "dave@example", "test@test.com", "alice@example.com"],
        "category": ["A", "B", "C", "D", "X"],
        "score": [10, 20, 30, 40, -1],
        "date": [datetime(2023, 1, 1), datetime(2023, 2, 1), datetime(2023, 3, 1), datetime(2021, 1, 1), datetime(2023, 5, 1)],
    })

import os, tempfile
os.chdir(tempfile.mkdtemp())

def write(path, text):
    with open(path, "w") as f:
        f.write(text)

df = make_members()
```

## Many rules at once

The setup is the same as in lesson 1, with these additions:

```python
pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)
pd.set_option("display.max_colwidth", 70)
from gchq_data_quality import (
    DataQualityConfig, DataQualityReport,
    ValuesAreUnique, ValuesAreComplete, ValuesMatchList, ValuesMatchRegex,
)

import os, tempfile
os.chdir(tempfile.mkdtemp())

def write(path, text):
    with open(path, "w") as f:
        f.write(text)
```

The two `os` lines make Python work in a new empty folder. `write` saves text to a file in that folder. This lesson uses it to create YAML files.

A `DataQualityConfig` holds a list of rules and information about the measurement. `config.execute(df)` runs every rule and returns a `DataQualityReport`.

```python example
config = DataQualityConfig(
    dataset_name="Members",
    lifecycle_stage="01 ingest",
    measurement_time="2025-01-01",
    rules=[
        ValuesAreUnique(field="id"),
        ValuesAreComplete(field="name", na_values="Missing"),
        ValuesMatchRegex(field="email", regex_pattern=r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$"),
        ValuesMatchList(field="category", valid_values=["A", "B", "C", "D"]),
    ],
)
report = config.execute(df)
print(len(config), "rules,", len(report), "results")
print(report.to_dataframe()[["dataset_name", "field", "data_quality_dimension", "pass_rate", "records_evaluated", "records_failed_ids"]])
```

---

## Information about the measurement

These fields describe a measurement. All are optional.

| Field | Example |
|---|---|
| `dataset_name` | `"Members"` |
| `dataset_id` | an ID in your data catalogue |
| `measurement_sample` | `"10% of records"` |
| `lifecycle_stage` | `"01 ingest"`, `"02 enrich"`. A number at the start makes the stages sort in order. |
| `measurement_time` | default: the current UTC time |

`execute` copies these fields from the config to every result.

You run a rule on its own with `rule.evaluate(df)`. What is `dataset_name` in that result?

```choice
- The name of the DataFrame variable, `"df"`
  : Python objects do not know the names of the variables that refer to them. The package does not try to find a name.
+ `None`
  : Only `DataQualityConfig.execute` copies the measurement fields to the results. A rule on its own has no dataset name.
- The `dataset_name` of the last config that ran
  : Rules do not store information from a config. Each result gets its fields from the config that runs it.
```

---

## The report as a table

`report.to_dataframe()` returns a pandas DataFrame with one row for each result. It has three options:

- `decimals`: the number of decimal places for `pass_rate` (default 4)
- `measurement_time_format`: a `strftime` format, for example `"%Y-%m-%d %H:%M"`
- `records_failed_ids_shift`: a number added to every integer row id

```python example
config = DataQualityConfig(
    measurement_time="2025-01-01",
    rules=[ValuesAreUnique(field="id"), ValuesAreComplete(field="name", na_values="Missing")],
)
report = config.execute(df)
table = report.to_dataframe(decimals=2, measurement_time_format="%Y-%m-%d %H:%M", records_failed_ids_shift=2)
print(table[["measurement_time", "field", "pass_rate", "records_failed_ids"]])
print(table.columns.tolist())
```

You save the report as a CSV file for a colleague, who opens it in Excel. Row 1 in Excel is the header. A failed record has DataFrame index 3. Which shift makes `records_failed_ids` show the Excel row number of that record?

```choice
- 0
  : The DataFrame index starts at 0, and Excel rows start at 1. The header uses row 1. So index 3 is in Excel row 5.
- 1
  : This corrects for counting from 0, but not for the header row.
+ 2
  : Index 0 is in Excel row 2, because row 1 is the header. So the shift is 2, and index 3 becomes 5.
```

---

## Adding results to a report

| Operation | Result | Changes the original? |
|---|---|---|
| `report += result` | adds `result` to `report` | yes |
| `report + other` | returns a new report | no |

Both accept a result, a list of results or another report. `DataQualityConfig` supports `len`, `+` and `+=` with rules in the same way.

```python
report = DataQualityReport()
result = ValuesAreUnique(field="id").evaluate(df)
report += result
combined = report + [result, result]
report += result
```

What are `len(report)` and `len(combined)`?

```choice
- 2 and 2
  : `combined` was made from `report` when `report` had 1 result, then 2 results were added to it.
+ 2 and 3
  : `report` gets 1 result, then another, so it has 2. `combined` is a new report with 1 + 2 = 3 results. The second `+=` does not change `combined`.
- 2 and 4
  : `combined` is a separate report. Later changes to `report` do not change it.
```

---

## Rules in a YAML file

You can write rules in a YAML file and load them with `DataQualityConfig.from_yaml(path)`. A file is easier to review and change than Python code, and it can be stored with the data pipeline.

In the file:

- The measurement fields are optional keys at the top.
- `rules` is a list. Each item starts with `-`.
- `function` gives the rule class in snake case: `values_match_regex` is `ValuesMatchRegex`.
- The other keys are the parameters of that class.

```python example
RULES = r"""
dataset_name: Members
rules:
  - field: id
    function: values_are_unique
  - field: name
    function: values_are_complete
    na_values: Missing
"""
write("rules.yaml", RULES)

config = DataQualityConfig.from_yaml("rules.yaml")
print(config.dataset_name, len(config))
print(config.rules[1])
print(config.execute(df).to_dataframe()[["field", "pass_rate"]])
```

The YAML is in a Python raw string, `r"""..."""`. In a raw string, Python keeps every backslash. Lesson 6 explains why this matters for regular expressions.

---

## Exercise: complete the rules file

Add two rules to the file:

- `values_match_regex` on `email`, with the pattern `'^[^@\s]+@[^@\s]+\.[a-z]{2,}$'` (keep the single quotes)
- `values_match_list` on `category`, with the valid values A, B, C and D

```python exercise
RULES = r"""
dataset_name: Members
rules:
  - field: id
    function: values_are_unique
  - field: name
    function: values_are_complete
    na_values: Missing
"""
write("rules.yaml", RULES)
config = DataQualityConfig.from_yaml("rules.yaml")
print(config.execute(df).to_dataframe()[["field", "data_quality_dimension", "pass_rate"]])
```

```python tests
def test_four_rules():
    "the file has 4 rules"
    c = DataQualityConfig.from_yaml("rules.yaml")
    assert len(c) == 4, f"The file has {len(c)} rules. Expected 4."

def test_regex_rule():
    "rule 3 is values_match_regex on email"
    r = DataQualityConfig.from_yaml("rules.yaml").rules[2]
    assert (r.function, r.field) == ("values_match_regex", "email"), f"Rule 3 is {r.function} on {r.field}."
    assert r.regex_pattern == r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$", f"The pattern is {r.regex_pattern!r}."

def test_list_rule():
    "rule 4 is values_match_list on category with A, B, C, D"
    r = DataQualityConfig.from_yaml("rules.yaml").rules[3]
    assert (r.function, r.field) == ("values_match_list", "category"), f"Rule 4 is {r.function} on {r.field}."
    assert r.valid_values == ["A", "B", "C", "D"], f"valid_values is {r.valid_values}."

def test_results():
    "the pass rates are 0.8, 0.6, 0.8, 0.8"
    rates = [x.pass_rate for x in DataQualityConfig.from_yaml("rules.yaml").execute(make_members()).results]
    assert rates == [0.8, 0.6, 0.8, 0.8], f"The pass rates are {rates}. Expected [0.8, 0.6, 0.8, 0.8]."
```

```hint
Copy the shape of the existing rules. Each rule starts with `  - field: ...` and its other keys line up under `field`.
```

```hint
A list can be written as `valid_values: [A, B, C, D]`.
```

```python solution
RULES = r"""
dataset_name: Members
rules:
  - field: id
    function: values_are_unique
  - field: name
    function: values_are_complete
    na_values: Missing
  - field: email
    function: values_match_regex
    regex_pattern: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  - field: category
    function: values_match_list
    valid_values: [A, B, C, D]
"""
write("rules.yaml", RULES)
config = DataQualityConfig.from_yaml("rules.yaml")
print(config.execute(df).to_dataframe()[["field", "data_quality_dimension", "pass_rate"]])
```

---

## YAML changes some words into other types

The package uses PyYAML, which follows YAML version 1.1. In that version, some unquoted words are not text:

| Unquoted in YAML | Loaded as |
|---|---|
| `yes`, `no`, `on`, `off`, `true`, `false` (any case) | `True` or `False` |
| `null`, `~` | `None` |
| `01`, `42` | the integer 1, 42 |
| `1.0` | the float 1.0 |

The `consent` column holds the text `"yes"` and `"no"`. The rule file has:

```yaml
- field: consent
  function: values_match_list
  valid_values: [yes, no]
```

What pass rate does the rule give for `["yes", "no", "yes"]`?

```choice
- 1.0
  : YAML loads `yes` and `no` as `True` and `False`. The text `"yes"` is not equal to `True`.
+ 0.0
  : `valid_values` is `[True, False]`. No text value in the column is equal to a boolean, so every value fails.
- A YAML error, because `yes` is a reserved word
  : The file loads without an error. The change of type is silent.
```

---

## Exercise: fix the consent values

Fix the YAML so that `valid_values` holds the text `"yes"` and `"no"`.

```python exercise
RULES = r"""
rules:
  - field: consent
    function: values_match_list
    valid_values: [yes, no]
"""
write("consent.yaml", RULES)
config = DataQualityConfig.from_yaml("consent.yaml")
print(config.rules[0].valid_values)

consent = pd.DataFrame({"consent": ["yes", "no", "unknown", "yes"]})
print(config.execute(consent).results[0].pass_rate)
```

```python tests
def test_values():
    "valid_values is ['yes', 'no']"
    v = DataQualityConfig.from_yaml("consent.yaml").rules[0].valid_values
    assert v == ["yes", "no"], f"valid_values is {v}. Expected ['yes', 'no']."

def test_rate():
    "3 of 4 values pass"
    c = DataQualityConfig.from_yaml("consent.yaml")
    rate = c.execute(pd.DataFrame({"consent": ["yes", "no", "unknown", "yes"]})).results[0].pass_rate
    assert rate == 0.75, f"The pass rate is {rate}. Expected 0.75."
```

```hint
Quotes make YAML load a value as text.
```

```python solution
RULES = r"""
rules:
  - field: consent
    function: values_match_list
    valid_values: ['yes', 'no']
"""
write("consent.yaml", RULES)
config = DataQualityConfig.from_yaml("consent.yaml")
print(config.rules[0].valid_values)

consent = pd.DataFrame({"consent": ["yes", "no", "unknown", "yes"]})
print(config.execute(consent).results[0].pass_rate)
```

---

## Which mistakes raise an error?

`from_yaml` checks the file with pydantic. Some mistakes raise an error and some do not:

| Mistake | Result |
|---|---|
| unknown key at the top, for example `datasetname:` | error: extra inputs are not permitted |
| unknown `function`, for example `values_are_uniq` | error that lists the valid function names |
| a required parameter is missing, for example no `regex_pattern` | error: field required |
| unknown key inside a rule, for example `na_value:` | **no error**: the key is ignored |

The example loads one file for each of the first three mistakes and prints the first error message:

```python example
mistakes = {
    "unknown top-level key": "datasetname: Members\nrules:\n  - field: name\n    function: values_are_complete\n",
    "unknown function": "rules:\n  - field: name\n    function: values_are_uniq\n",
    "missing regex_pattern": "rules:\n  - field: email\n    function: values_match_regex\n",
}
for mistake, text in mistakes.items():
    write("mistake.yaml", text)
    try:
        DataQualityConfig.from_yaml("mistake.yaml")
        print(mistake, "-> no error")
    except Exception as e:
        print(mistake, "->", type(e).__name__ + ":", e.errors()[0]["msg"][:60])
```

The fourth mistake loads with no error. The rule has `na_value` instead of `na_values`, so the package ignores the key and `"Missing"` counts as present:

```python example
write("typo.yaml", r"""
rules:
  - field: name
    function: values_are_complete
    na_value: Missing
""")
rule = DataQualityConfig.from_yaml("typo.yaml").rules[0]
print("na_values is", rule.na_values)
print("pass rate:", rule.evaluate(df).pass_rate)
```

---

## Scenario: the na_values do nothing

A completeness rule on `name` in a YAML file reports 0.8. You know that one record has the name `"Missing"`, so you expected 0.6. The file loads with no error. What do you check first?

```choice
- The pandas version, because the comparison may have changed
  : Nothing suggests a version problem. Check that the rule has the parameters you think it has.
+ The loaded rule: `config.rules[i].na_values`. If it is `None`, look for a misspelled key in the file
  : Inside a rule, an unknown key such as `na_value` or `navalues` is ignored with no error. Printing the loaded rule shows the parameters that the package uses.
- Whether `"Missing"` needs to be in a list
  : `na_values` accepts one value or a list. One value works.
```

---

## Expressions in YAML

In YAML, a value cannot start with a backtick unless it is in quotes. Put expressions in single quotes. Inside them, use double quotes for text values.

```yaml
- field: age
  function: values_match_expression
  expression:
    if: '`age` < 18'
    then: '`category` == "D"'
```

`` expression: `age` > 3 `` without quotes raises a YAML error: `found character '`' that cannot start any token`.

---

## Several files

`from_yaml` also accepts a list of files, for example one file of date rules and one of name rules. The package joins the rules from all files.

```python example
write("a.yaml", "dataset_name: First\nrules:\n  - field: id\n    function: values_are_unique\n")
write("b.yaml", "dataset_name: Second\nrules:\n  - field: name\n    function: values_are_complete\n")

config = DataQualityConfig.from_yaml(["a.yaml", "b.yaml"])
print(config.dataset_name, len(config))
```

Which `dataset_name` does the joined config use?

```choice
+ The one from the first file
  : The package takes the measurement fields from the first file only, and prints a warning. It joins only the `rules`.
- The one from the last file
  : Later files do not replace the fields of the first file.
- Both, as a list
  : `dataset_name` is one value. The package keeps the first.
```

---

## From a report back to a file

A useful way to write a rules file: try rules in Python, then save them.

```mermaid
flowchart LR
    a[Rules in Python] --> b[config.execute]
    b --> c[DataQualityReport]
    c --> d[DataQualityConfig.from_report]
    d --> e[config.to_yaml]
    e --> f[Edit the YAML file]
    f --> g[DataQualityConfig.from_yaml]
```

Each result stores its rule as JSON in `rule_data`. `from_report` reads these. `to_yaml` writes every parameter, including the ones with default values, so you can remove lines you do not need.

```python example
config = DataQualityConfig(
    dataset_name="Members",
    measurement_time="2025-01-01",
    rules=[ValuesAreUnique(field="id"), ValuesMatchList(field="category", valid_values=["A", "B"])],
)
report = config.execute(df)

again = DataQualityConfig.from_report(report)
again.to_yaml("from_report.yaml", overwrite=True)
with open("from_report.yaml") as f:
    print(f.read())
```

---

## Puzzle: a complete rules file

Fix and complete the file. The report must have these 4 results, in this order:

| field | rule | pass rate |
|---|---|---|
| `name` | complete, with `"Missing"` as missing | 0.6 |
| `age` | from 0 to 120 | 0.8 |
| `age` | if age is under 18, category is D | 0.5 |
| `date` | on or after 2023-01-01 | 0.8 |

Every result must have `dataset_name` `"Members"`.

```python exercise
RULES = r"""
dataset_name: Members
lifecycle_stage: 01 ingest
rules:
  - field: name
    function: values_are_complete
    na_value: Missing
  - field: age
    function: values_match_numerical_range
    min_value: 0
    max_value: 120
  - field: age
    function: values_match_expression
    expression:
      if: '`age` < 18'
      then: '`category` == "D"'
"""
write("members.yaml", RULES)
report = DataQualityConfig.from_yaml("members.yaml").execute(df)
print(report.to_dataframe()[["dataset_name", "field", "data_quality_dimension", "pass_rate"]])
```

```python tests
def _report():
    return DataQualityConfig.from_yaml("members.yaml").execute(make_members())

def test_count():
    "the report has 4 results"
    n = len(_report())
    assert n == 4, f"The report has {n} results. Expected 4."

def test_name():
    "name completeness is 0.6"
    r = _report().results[0]
    assert r.pass_rate == 0.6, f"name completeness is {r.pass_rate}. Expected 0.6: check the key for missing values."

def test_rates():
    "the pass rates are 0.6, 0.8, 0.5, 0.8"
    rates = [r.pass_rate for r in _report().results]
    assert rates == [0.6, 0.8, 0.5, 0.8], f"The pass rates are {rates}."

def test_dataset_name():
    "every result has dataset_name Members"
    names = {r.dataset_name for r in _report().results}
    assert names == {"Members"}, f"The dataset names are {names}."
```

```hint
One key in the first rule is misspelled, and the file has no rule for `date`.
```

```hint
The date rule is `function: values_match_static_time_bounds` with `start_date: '2023-01-01'`.
```

```python solution
RULES = r"""
dataset_name: Members
lifecycle_stage: 01 ingest
rules:
  - field: name
    function: values_are_complete
    na_values: Missing
  - field: age
    function: values_match_numerical_range
    min_value: 0
    max_value: 120
  - field: age
    function: values_match_expression
    expression:
      if: '`age` < 18'
      then: '`category` == "D"'
  - field: date
    function: values_match_static_time_bounds
    start_date: '2023-01-01'
"""
write("members.yaml", RULES)
report = DataQualityConfig.from_yaml("members.yaml").execute(df)
print(report.to_dataframe()[["dataset_name", "field", "data_quality_dimension", "pass_rate"]])
```

---

## Recap

- `DataQualityConfig(rules=[...]).execute(df)` returns a `DataQualityReport` and copies the measurement fields to every result.
- `report.to_dataframe()` has the options `decimals`, `measurement_time_format` and `records_failed_ids_shift`.
- `+=` changes a report or config. `+` returns a new one.
- In a YAML file, `function` names the rule in snake case, and the other keys are its parameters.
- Quote YAML values that must be text, such as `'yes'`, `'no'` and `'01'`. Quote expressions that use backticks.
- A misspelled key inside a rule is ignored with no error. Print the loaded rules to check them.
- With several files, only the first file's measurement fields are used.
- `from_report` and `to_yaml` turn rules that you tried in Python into a file.

The next lesson covers regular expressions in YAML files.
