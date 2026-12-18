---
title: Capstone: a rules file for deliveries
description: Write a rules file and a patterns file that use ideas from all seven lessons, and check them against 17 tests.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
import warnings
warnings.simplefilter("ignore", UserWarning)
import os, re, tempfile
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)
import yaml
from gchq_data_quality import (
    DataQualityConfig, DataQualityReport,
    ValuesAreUnique, ValuesAreComplete, ValuesMatchRegex,
)
os.chdir(tempfile.mkdtemp())

def write(path, text):
    with open(path, "w") as f:
        f.write(text)

def make_deliveries():
    return pd.DataFrame({
        "order_id": ["ORD-0001", "ORD-0002", "ORD-0003", "ORD-0003", "UNKNOWN", "ORD-12", "ORD-00071", "ORD-0008"],
        "email": ["ann@example.com", "bob@example", "cat@example.org", "dan@example.com", None, "eve@example.co.uk", "fay@example.com", "gus@example.com"],
        "country": ["GB", "FR", "gb", "DE", "IE", "GB ", "FR", "US"],
        "weight_kg": [0.5, 30, 31.5, 0.1, 12, "heavy", 0, 2.0],
        "status": ["shipped", "shipped", "cancelled", "shipped", "pending", "shipped", "cancelled", "shipped"],
        "ordered_at": ["2024-01-03 09:00", "2024-02-10 14:00", "2024-03-01 08:00", "2023-12-31 23:30", "2024-06-15 10:00", "2024-07-01 12:00", "2024-08-20 16:00", "2024-12-31 18:00"],
        "shipped_at": ["2024-01-04 10:00", "2024-02-12 14:00", None, "2024-01-01 09:00", None, "2024-07-04 12:00", None, "2025-01-01 09:00"],
        "refund": [0, 0, 12.5, 0, 0, 5, 20, 0],
        "consent": ["yes", "no", "yes", "no", "yes", "yes", "no", "maybe"],
    })

def build_report(rules_text, patterns_text):
    write("patterns.yaml", patterns_text)
    write("deliveries.yaml", rules_text)
    config = DataQualityConfig.from_yaml("deliveries.yaml", regex_yaml_path="patterns.yaml")
    return config.execute(make_deliveries())

def show_report(rules_text, patterns_text):
    try:
        report = build_report(rules_text, patterns_text)
    except Exception as e:
        print("The files could not be loaded or run.")
        print(type(e).__name__ + ":", e)
        return None
    print(report.to_dataframe()[["field", "data_quality_dimension", "records_evaluated", "records_passed", "pass_rate"]])
    return report

deliveries = make_deliveries()
```

## The task

A courier company sends you a table of deliveries every day. Your team wants to measure its quality each day with the same rules. Your task is to write three things:

1. `PATTERNS`: the text of a patterns file with two named regular expressions.
2. `RULES`: the text of a rules file with ten rules.
3. `field_pass_rates(report)`: a function that combines the results of a report into one pass rate for each field.

The task uses ideas from all seven lessons: pass rates and `na_values` (lesson 1), lists, ranges and patterns (lesson 2), expressions with if/then (lesson 3), time windows (lesson 4), YAML files (lesson 5), patterns files (lesson 6) and combined pass rates (lesson 7).

```mermaid
flowchart LR
    data[(deliveries table)] --> run[DataQualityConfig.execute]
    rules[RULES text<br/>deliveries.yaml] --> load[from_yaml]
    patterns[PATTERNS text<br/>patterns.yaml] --> load
    load --> run
    run --> report[DataQualityReport]
    report --> combine["field_pass_rates(report)"]
```

This is the table. It has 8 rows.

```python example
print(deliveries)
```

Which of these values does a `ValuesMatchList` rule with `valid_values: [GB, FR, DE, IE]` accept?

```choice
- `gb`, because the rule ignores case
  : The rule compares values exactly. `gb` is not equal to `GB`.
- `GB ` (with a space at the end), because the rule removes spaces
  : The rule does not change the values. `"GB "` is not equal to `"GB"`.
+ Only `GB`, `FR`, `DE` and `IE`, written exactly like that
  : List rules compare values exactly, including case and spaces. So `gb`, `GB ` and `US` fail, and the pass rate of the country rule is 5/8.
```

---

## How the checks work

Every code cell in this lesson runs this setup first:

```python
import warnings
warnings.simplefilter("ignore", UserWarning)
import os, re, tempfile
import pandas as pd
import yaml
from gchq_data_quality import (
    DataQualityConfig, DataQualityReport,
    ValuesAreUnique, ValuesAreComplete, ValuesMatchRegex,
)
os.chdir(tempfile.mkdtemp())

def write(path, text):
    with open(path, "w") as f:
        f.write(text)

def build_report(rules_text, patterns_text):
    write("patterns.yaml", patterns_text)
    write("deliveries.yaml", rules_text)
    config = DataQualityConfig.from_yaml("deliveries.yaml", regex_yaml_path="patterns.yaml")
    return config.execute(make_deliveries())
```

`make_deliveries()` returns the table from the previous step, and `deliveries` holds one copy of it. The setup hides the package's warnings, so that the output shows only the report.

`show_report(RULES, PATTERNS)` calls `build_report`. It prints the report table, or the error if the files cannot be loaded.

The capstone is one exercise. When you press **Check**, the page runs all the checks and lists each one with ✓ or ✗. Each failed check says what it found and what it expected. **Show the checks** shows the test code. Work on one failed check at a time, in any order.

The starter code already contains some rules. It has several mistakes of the kinds that the lessons described. Which of these mistakes does **not** raise an error when the file loads?

```choice
- A pattern in double quotes that contains `\d`
  : In a double-quoted YAML string, `\d` is an escape sequence that YAML does not know. `yaml.safe_load` raises an error.
+ A misspelled key in a rule, such as `na_value` instead of `na_values`
  : The package ignores keys that it does not know, with no error. The rule runs without the setting, and the pass rate is different. Lesson 5 showed this.
- A rule that uses `function: values_match_regexp`
  : A function name that the package does not know raises an error when the file loads.
```

---

## The requirements

Write the files so that the report has exactly these 10 results, with these pass rates. `UNKNOWN` in `order_id` means "missing" in all three `order_id` rules. The report's `dataset_name` is `Deliveries`.

| # | Field | Requirement | Pass rate |
|---|---|---|---|
| 1 | `order_id` | complete | 7/8 |
| 2 | `order_id` | unique | 6/7 |
| 3 | `order_id` | matches the pattern named `ORDER_ID`: `ORD-` and exactly four digits | 5/7 |
| 4 | `email` | matches the pattern named `EMAIL`: `^[^@\s]+@[^@\s]+\.[a-z]{2,}$` | 6/7 |
| 5 | `country` | is one of `GB`, `FR`, `DE`, `IE` | 5/8 |
| 6 | `weight_kg` | from 0.1 to 30 kg, both included | 5/7 |
| 7 | `shipped_at` | from 0 to 2 days after `ordered_at` in the same row | 4/5 |
| 8 | `refund` | if the status is not `cancelled`, the refund is 0 | 5/6 |
| 9 | `consent` | is the text `yes` or the text `no` | 7/8 |
| 10 | `ordered_at` | any time in the year 2024, including the evening of 31 December | 7/8 |

Then finish `field_pass_rates(report)`. It returns a dictionary from each field in the report to the sum of `records_passed` divided by the sum of `records_evaluated` for that field.

```python exercise
PATTERNS = r"""
ORDER_ID: "^ORD-\d{4}"
EMAIL: |
  ^[^@\s]+@[^@\s]+\.[a-z]{2,}$
"""

RULES = r"""
dataset_name: Deliveries
rules:
  - field: order_id
    function: values_are_complete
    na_value: UNKNOWN
  - field: order_id
    function: values_match_regex
    regex_pattern: order_id
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL
  - field: consent
    function: values_match_list
    valid_values: [yes, no]
"""


def field_pass_rates(report):
    """Return {field: combined pass rate} for a DataQualityReport."""
    table = report.to_dataframe()
    return table.groupby("field")["pass_rate"].mean().to_dict()


report = show_report(RULES, PATTERNS)
if report is not None:
    print(field_pass_rates(report))
```

```python tests report
from fractions import Fraction

def _patterns():
    try:
        loaded = yaml.safe_load(PATTERNS)
    except yaml.YAMLError as e:
        raise AssertionError(f"PATTERNS is not valid YAML:\n{e}")
    assert isinstance(loaded, dict), f"PATTERNS must load as a dictionary of name: pattern. It loads as {type(loaded).__name__}."
    return loaded

_cache = {}

def _load():
    # Load the files once for all checks. Keep the error, if there is one.
    if "report" not in _cache:
        try:
            _cache["report"] = build_report(RULES, PATTERNS)
        except Exception as e:
            _cache["report"] = None
            _cache["error"] = f"{type(e).__name__}: {e}"
    return _cache["report"]

def _report():
    report = _load()
    assert report is not None, "Not checked: the files did not load. See the check \"the rules file loads and runs\"."
    return report

def _result(field, dimension):
    found = [r for r in _report().results
             if r.field == field and str(r.data_quality_dimension).split(".")[-1] == dimension]
    assert found, f"The report has no {dimension} result for the field {field!r}."
    assert len(found) == 1, f"The report has {len(found)} {dimension} results for {field!r}. Expected 1."
    return found[0]

def _expect(field, dimension, passed, evaluated, advice):
    r = _result(field, dimension)
    got = f"{r.records_passed}/{r.records_evaluated}"
    assert (r.records_passed, r.records_evaluated) == (passed, evaluated), (
        f"The {dimension} rule for {field!r} gives {got} (pass rate {r.pass_rate}). Expected {passed}/{evaluated}.\n{advice}"
    )

def test_patterns_yaml():
    "PATTERNS is valid YAML with the names ORDER_ID and EMAIL"
    names = sorted(_patterns())
    assert names == ["EMAIL", "ORDER_ID"], f"The names in PATTERNS are {names}. Expected ['EMAIL', 'ORDER_ID'] (case matters)."

def test_patterns_exact():
    "each pattern compiles, ends with $ and has no newline character"
    for name, pattern in _patterns().items():
        assert isinstance(pattern, str), f"{name} loads as {type(pattern).__name__}, not as text."
        assert "\n" not in pattern, f"{name} ends with a newline character: {pattern!r}. The block form | adds it. Use |- or a single-quoted string."
        try:
            re.compile(pattern)
        except re.error as e:
            raise AssertionError(f"{name} is not a valid regular expression: {e}")
        assert pattern.endswith("$"), f"{name} is {pattern!r}. Without $ at the end, the pattern also matches values with extra characters after the match."

def test_loads():
    "the rules file loads and runs with the patterns file"
    assert _load() is not None, "The files could not be loaded or run:\n" + _cache["error"]

def test_dataset_name():
    "every result has dataset_name Deliveries"
    names = {r.dataset_name for r in _report().results}
    assert names == {"Deliveries"}, f"The dataset names are {names}."

def test_count():
    "the report has exactly 10 results"
    n = len(_report())
    assert n == 10, f"The report has {n} results. Expected 10."

def test_1_complete():
    "1. order_id complete: 7/8"
    _expect("order_id", "Completeness", 7, 8,
            "A completeness rule counts nulls as failures. UNKNOWN must count as null: check the spelling of na_values.")

def test_2_unique():
    "2. order_id unique: 6/7"
    _expect("order_id", "Uniqueness", 6, 7,
            "If you got 7/8, the rule treats UNKNOWN as a value. Add na_values: UNKNOWN, so the rule skips it.")

def test_3_order_pattern():
    "3. order_id matches ORDER_ID: 5/7"
    _expect("order_id", "Validity", 5, 7,
            "ORD-12 and ORD-00071 must fail, and UNKNOWN must be skipped. 0/8 means the name was not replaced: "
            "the value of regex_pattern must equal a name in PATTERNS exactly, including case. "
            "6/7 means the pattern has no $ at the end. 5/8 means UNKNOWN was not skipped.")

def test_4_email():
    "4. email matches EMAIL: 6/7"
    _expect("email", "Validity", 6, 7,
            "Only bob@example must fail. 0/7 usually means that the pattern ends with a newline character (block form |).")

def test_5_country():
    "5. country is GB, FR, DE or IE: 5/8"
    _expect("country", "Accuracy", 5, 8,
            "Use values_match_list with valid_values: [GB, FR, DE, IE].")

def test_6_weight():
    "6. weight_kg from 0.1 to 30: 5/7"
    _expect("weight_kg", "Validity", 5, 7,
            "Use values_match_numerical_range with min_value: 0.1 and max_value: 30. The limits are inclusive. "
            "The text 'heavy' becomes null and is skipped, so 7 records are evaluated.")

def test_7_shipped():
    "7. shipped_at 0 to 2 days after ordered_at: 4/5"
    _expect("shipped_at", "Timeliness", 4, 5,
            "Use values_match_relative_time_bounds with reference_column: ordered_at. "
            "The window is reference + start_timedelta to reference + end_timedelta, so after means start 0d and end 2d.")

def test_8_refund():
    "8. refund is 0 unless cancelled: 5/6"
    _expect("refund", "Consistency", 5, 6,
            "Use values_match_expression with if and then keys, so that only rows that are not cancelled are evaluated. "
            "Put backticks around column names, and quote the expressions in YAML.")

def test_9_consent():
    "9. consent is the text yes or no: 7/8"
    _expect("consent", "Accuracy", 7, 8,
            "Without quotes, YAML reads yes and no as True and False. Write valid_values: ['yes', 'no'].")

def test_10_ordered():
    "10. ordered_at in 2024: 7/8"
    _expect("ordered_at", "Timeliness", 7, 8,
            "Use values_match_static_time_bounds. A date with no time means midnight at the start of that day, "
            "so end_date '2024-12-31' excludes 18:00 on 31 December. Use '2024-12-31 23:59:59.999999'. Quote the dates.")

def _known_report():
    df = make_deliveries()
    report = DataQualityReport()
    report += ValuesAreComplete(field="order_id", na_values="UNKNOWN").evaluate(df)
    report += ValuesAreUnique(field="order_id", na_values="UNKNOWN").evaluate(df)
    report += ValuesMatchRegex(field="order_id", regex_pattern=r"^ORD-\d{4}$", na_values="UNKNOWN").evaluate(df)
    report += ValuesMatchRegex(field="email", regex_pattern=r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$").evaluate(df)
    return report

def test_combined_rate():
    "field_pass_rates adds the counts: order_id is 18/22"
    got = field_pass_rates(_known_report())
    assert isinstance(got, dict), f"field_pass_rates returned {type(got).__name__}. Expected a dict."
    value = got.get("order_id")
    assert value is not None and abs(value - 18 / 22) < 1e-9, (
        f"order_id is {value}. Expected (7 + 6 + 5) / (8 + 7 + 7) = 18/22 = {18 / 22:.4f}. "
        "The mean of the three pass rates gives a different number, because the rules evaluate different numbers of records."
    )

def test_combined_fields():
    "field_pass_rates has one entry for each field"
    got = field_pass_rates(_known_report())
    assert sorted(got) == ["email", "order_id"], f"The keys are {sorted(got)}. Expected ['email', 'order_id']."
    assert abs(got["email"] - 6 / 7) < 1e-9, f"email is {got['email']}. Expected 6/7 = {6 / 7}."
```

```hint
Start with the first failed check in the list. The message under it names the rule and the setting to change. The three `order_id` rules each need `na_values: UNKNOWN`.
```

```hint
In `PATTERNS`, use single quotes: `ORDER_ID: '^ORD-\d{4}$'`. For `EMAIL`, use single quotes too, or `|-` instead of `|`. In `RULES`, `regex_pattern` must be `ORDER_ID`, in capitals.
```

```hint
The function names are `values_are_unique`, `values_match_list`, `values_match_numerical_range`, `values_match_relative_time_bounds`, `values_match_expression` and `values_match_static_time_bounds`. For rule 8, write ``if: "`status` != 'cancelled'"`` and ``then: '`refund` == 0'`` under `expression:`.
```

```hint
In `field_pass_rates`, group by `field` and sum the columns `records_passed` and `records_evaluated`, then divide one sum by the other.
```

```python solution
PATTERNS = r"""
ORDER_ID: '^ORD-\d{4}$'
EMAIL: '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
"""

RULES = r"""
dataset_name: Deliveries
rules:
  - field: order_id
    function: values_are_complete
    na_values: UNKNOWN
  - field: order_id
    function: values_are_unique
    na_values: UNKNOWN
  - field: order_id
    function: values_match_regex
    regex_pattern: ORDER_ID
    na_values: UNKNOWN
  - field: email
    function: values_match_regex
    regex_pattern: EMAIL
  - field: country
    function: values_match_list
    valid_values: [GB, FR, DE, IE]
  - field: weight_kg
    function: values_match_numerical_range
    min_value: 0.1
    max_value: 30
  - field: shipped_at
    function: values_match_relative_time_bounds
    reference_column: ordered_at
    start_timedelta: 0d
    end_timedelta: 2d
  - field: refund
    function: values_match_expression
    expression:
      if: "`status` != 'cancelled'"
      then: '`refund` == 0'
  - field: consent
    function: values_match_list
    valid_values: ['yes', 'no']
  - field: ordered_at
    function: values_match_static_time_bounds
    start_date: '2024-01-01'
    end_date: '2024-12-31 23:59:59.999999'
"""


def field_pass_rates(report):
    """Return {field: combined pass rate} for a DataQualityReport."""
    table = report.to_dataframe()
    totals = table.groupby("field")[["records_passed", "records_evaluated"]].sum()
    return (totals["records_passed"] / totals["records_evaluated"]).to_dict()


report = show_report(RULES, PATTERNS)
if report is not None:
    print(field_pass_rates(report))
```

---

## Which lesson each check came from

| Check | Idea | Lesson |
|---|---|---|
| 1, 2 | `na_values`, completeness counts nulls, uniqueness fails later copies | 1 |
| 3, 4, 5, 6 | exact list matches, inclusive ranges, text that is not a number, `$` at the end of a pattern | 2 |
| 8 | if/then expressions, backticks | 3 |
| 7, 10 | relative windows with `reference_column`, midnight at the end of a fixed window | 4 |
| 9, file loads | function names in snake case, quoting `yes` and `no`, misspelled keys | 5 |
| patterns checks | single quotes, `|` adds a newline, names must match exactly | 6 |
| `field_pass_rates` | add the counts, not the pass rates | 7 |

The next day, the same rules run on a new table. Every check is the same as today, except check 4: the email rule now gives 0 out of 7,900. Nobody changed the data pipeline. What do you check first?

```choice
- The email addresses in the new table, because they are all invalid
  : This is possible, but a fall from 6/7 to exactly 0 in one day, in one rule only, more often has a cause in the rule.
+ The history of the patterns file and the rules file, for a change to `EMAIL`
  : A rule that fails every value is the sign of a pattern that cannot match: a name that is not in the patterns file, or a pattern that now ends with a newline. Compare the files with yesterday's version before you look at the data.
- The `records_evaluated` count, because 0 records were evaluated
  : 7,900 records were evaluated. When no record is evaluated, the pass rate is `None`, not 0.
```

---

## Recap

You wrote one rules file and one patterns file that measure a table in five dimensions, and a function that summarises the report. The ideas from the course that the checks tested:

- `na_values` makes placeholder values count as null. Only completeness counts nulls as failures.
- List, range and pattern rules compare exactly. Range limits are inclusive. End patterns with `$`.
- `if`/`then` expressions evaluate only the rows where `if` is true.
- A date with no time is midnight. `reference_column` gives each row its own reference date.
- In YAML, quote `'yes'`, `'no'`, dates and expressions. A misspelled key is ignored with no error.
- In a patterns file, use single quotes or `|-`, and use the exact name in `regex_pattern`.
- Combine pass rates by adding `records_passed` and `records_evaluated`.

This is the end of the gchq-data-quality course.
