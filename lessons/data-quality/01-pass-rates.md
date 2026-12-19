---
title: Rules, results and pass rates
description: What a pass rate measures, which records a rule evaluates, uniqueness, completeness and na_values.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
from tables import print_table
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
from datetime import datetime
import pandas as pd
from gchq_data_quality import ValuesAreUnique, ValuesAreComplete, ValuesMatchRegex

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

df = make_members()
```

## A table with problems

This course teaches the Python package [gchq-data-quality](https://gchq.github.io/gchq-data-quality/). The package measures the quality of a pandas DataFrame with rules. Each rule gives a number from 0 to 1.

Here is a small table of sports club members. It has some problems on purpose. This lesson uses the `id`, `name` and `score` columns. Later lessons use the other columns.

Every code cell in this lesson runs these lines first:

```python
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
from datetime import datetime
import pandas as pd
from gchq_data_quality import ValuesAreUnique, ValuesAreComplete, ValuesMatchRegex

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

df = make_members()
```

The three `warnings` lines make each warning from the package print as one short line, every time it occurs.

`print_table(df)` prints a DataFrame as a table. It is a helper from this site, not part of pandas. These lessons use it in place of `print(df)` so that the columns line up on the page.

```python example
print_table(df)
```

---

## Predict a uniqueness score

The `id` column is `[1, 2, 3, 3, 5]`. A uniqueness rule checks that no value occurs more than once.

The rule gives the **pass rate**: the number of records that pass, divided by the number of records that the rule checks.

What pass rate does a uniqueness rule give for `id`?

```choice
- 0.6
  : This counts both copies of `3` as failures. The package marks only the second and later copies as failures. The first `3` passes.
+ 0.8
  : The rule checks 5 records. The first `3` passes and the second `3` fails, so 4 of 5 records pass.
- 0.75
  : This divides the 3 values that occur once by the 4 distinct values. The pass rate counts records, not distinct values.
- 1.0
  : The value `3` occurs twice, so at least one record fails.
```

---

## Running a rule

You create a rule object, then call `evaluate(df)`. The result is a `DataQualityResult` object.

```python example
rule = ValuesAreUnique(field="id")
result = rule.evaluate(df)

print("pass rate:        ", result.pass_rate)
print("records evaluated:", result.records_evaluated)
print("records passed:   ", result.records_passed)
print("failed row ids:   ", result.records_failed_ids)
print("failed sample:    ", result.records_failed_sample)
print("dimension:        ", result.data_quality_dimension)
```

- `field` is the column that the rule checks.
- `records_failed_ids` lists the index labels of failed rows. The index of this DataFrame starts at 0, so `[3]` is the fourth row.
- `records_failed_sample` lists failed values, as one dictionary for each failed value. By default both lists hold at most 10 entries. To change the limit, set `SampleConfig.RECORDS_FAILED_SAMPLE_SIZE` (import it from `gchq_data_quality.globals`).

---

## Three copies

A column has the values `[3, 3, 3]`. What does `ValuesAreUnique` give for this column?

```choice
- 0.0
  : The rule does not fail every copy. The first copy passes.
+ 1/3, with failed row ids [1, 2]
  : The first `3` (row 0) passes. Rows 1 and 2 are repeats, so they fail. 1 of 3 records passes.
- 1/3, with failed row ids [0, 1]
  : The rule keeps the first copy and fails the later copies, so rows 1 and 2 fail.
- 1.0
  : There is only one distinct value, but the rule counts each record. Two records repeat an earlier value.
```

Run it to check:

```python example
r = ValuesAreUnique(field="n").evaluate(pd.DataFrame({"n": [3, 3, 3]}))
print(r.pass_rate, r.records_failed_ids)
```

---

## The six dimensions

The package groups rules by the six DAMA data quality dimensions. Each rule class has a default dimension.

| Dimension | Question | Rule classes |
|---|---|---|
| Uniqueness | Does a value occur only once? | `ValuesAreUnique` |
| Completeness | Is a value present? | `ValuesAreComplete` |
| Accuracy | Is the value in an authoritative list? | `ValuesMatchList` |
| Validity | Does the value have the right format or range? | `ValuesMatchRegex`, `ValuesMatchNumericalRange` |
| Consistency | Do values in a row agree with each other? | `ValuesMatchExpression` |
| Timeliness | Is a date inside a time window? | `ValuesMatchStaticTimeBounds`, `ValuesMatchRelativeTimeBounds` |

A rule can have a different dimension. Pass `data_quality_dimension="Validity"`, for example.

A member's date of birth is in the future. Which dimension should the rule that detects this use?

```choice
- Validity, because it is the only correct answer
  : The date is also inaccurate and inconsistent with the measurement date. The package documentation says that more than one dimension is defensible.
- Timeliness, because the rule compares dates
  : Timeliness is one reasonable choice, but not the only one.
+ Any reasonable dimension, as long as the team uses the same choice every time
  : The package documentation recommends this. The dimension groups results in reports. A consistent choice makes results from different datasets and dates comparable.
```

---

## Completeness

`ValuesAreComplete` checks that a value is present. A value is missing if pandas treats it as null: `None`, `NaN` or `NaT`.

The `name` column is `["John", "Jane", "Dave", None, "Missing"]`. What pass rate does `ValuesAreComplete(field="name")` give?

```choice
- 0.6
  : This treats the text `"Missing"` as a missing value. The package does not read the meaning of text. `"Missing"` is a string, so it is present.
+ 0.8
  : Only `None` is null. 4 of 5 values are present.
- 1.0
  : `None` is a null value, so one record fails.
```

---

## Values that mean "missing"

Data often uses a special value to mean "missing", for example `"Missing"`, `"N/A"`, `""` or `-1`. The package treats these as normal values.

Every rule has the parameter `na_values`. The rule replaces each listed value with null before it checks the column. `na_values` can be one value or a list.

```python example
rule = ValuesAreComplete(field="name")
print("default:          ", rule.evaluate(df).pass_rate)

rule = ValuesAreComplete(field="name", na_values="Missing")
print("na_values=Missing:", rule.evaluate(df).pass_rate)

blanks = pd.DataFrame({"x": ["a", "", " ", None]})
print("empty string and space are present:", ValuesAreComplete(field="x").evaluate(blanks).pass_rate)
```

The rule compares each value exactly. `""` and `" "` are different values, so list each form that your data uses.

---

## Exercise: blank phone numbers

The `phone` column uses `"N/A"`, `""` and `"  "` (two spaces) to mean "no phone number". Change the rule so that it treats all three as missing.

```python exercise
phones = pd.DataFrame({"phone": ["01632 960001", "", "N/A", None, "  ", "01632 960002"]})

rule = ValuesAreComplete(field="phone", na_values=["N/A"])
result = rule.evaluate(phones)
print(result.pass_rate, result.records_failed_ids)
```

```python tests
def test_pass_rate():
    "2 of 6 phone numbers are present"
    assert abs(result.pass_rate - 2 / 6) < 1e-9, f"The pass rate is {result.pass_rate}. Expected 2/6 = 0.333."

def test_all_rows_checked():
    "completeness checks all 6 rows"
    assert result.records_evaluated == 6, f"records_evaluated is {result.records_evaluated}. Expected 6."

def test_failed_rows():
    "rows 1 to 4 fail"
    assert result.records_failed_ids == [1, 2, 3, 4], f"The failed rows are {result.records_failed_ids}. Expected [1, 2, 3, 4]."
```

```hint
The rule compares values exactly. Which two values in the data still count as present?
```

```hint
Add `""` and `"  "` (two spaces) to the list.
```

```python solution
phones = pd.DataFrame({"phone": ["01632 960001", "", "N/A", None, "  ", "01632 960002"]})

rule = ValuesAreComplete(field="phone", na_values=["N/A", "", "  "])
result = rule.evaluate(phones)
print(result.pass_rate, result.records_failed_ids)
```

---

## Other rules skip null values

`ValuesAreComplete` counts null values as failures. Every other rule **skips** null values: they are not in `records_evaluated`.

```mermaid
flowchart LR
    rows[All rows] --> isnull{Value is null?}
    isnull -- yes --> skipped[Skipped: not evaluated]
    isnull -- no --> evaluated[Evaluated]
    evaluated --> test{Passes the rule?}
    test -- yes --> passed[Passed]
    test -- no --> failed[Failed]
```

The package documentation gives the reason. Suppose 1,000,000 email values are null and 10 are present and valid. If null counted as invalid, the validity pass rate would be 0.00001. That number hides two facts: there are few emails, and the emails that exist are valid. A completeness rule reports the first fact. A validity rule reports the second.

---

## Predict: a validity rule with nulls

```python
emails = pd.DataFrame({"email": ["a@example.com", None, None, None, "bad"]})
rule = ValuesMatchRegex(field="email", regex_pattern=r"^\S+@\S+\.\S+$")
r = rule.evaluate(emails)
```

What are `r.records_evaluated` and `r.pass_rate`?

```choice
- 5 and 0.2
  : This counts the 3 null values as failures. Only `ValuesAreComplete` does that.
+ 2 and 0.5
  : The 3 null values are skipped. Of the 2 values that the rule checks, `"a@example.com"` passes and `"bad"` fails.
- 5 and 0.8
  : This counts the 3 null values as passes. Skipped values are not counted at all.
```

---

## When nothing is evaluated

If every value in the column is null, the rule evaluates 0 records. The pass rate is then `None`, not 0 and not 1.

```python example
empty = pd.DataFrame({"email": [None, None]})
r = ValuesMatchRegex(field="email", regex_pattern=r"^\S+@\S+$").evaluate(empty)
print(r.pass_rate, r.records_evaluated, r.records_passed)
```

When you combine or plot pass rates, treat `None` as "no measurement". Do not replace it with 0.

---

## Exercise: a placeholder breaks uniqueness

The `ref` column holds customer references. The value `"UNKNOWN"` means that the reference is missing. The current rule reports the second `"UNKNOWN"` as a duplicate.

Change the rule so that `"UNKNOWN"` counts as missing. Then only real duplicates fail.

```python exercise
refs = pd.DataFrame({"ref": ["C1", "C2", "UNKNOWN", "UNKNOWN", "C3", "C2"]})

rule = ValuesAreUnique(field="ref")
result = rule.evaluate(refs)
print(result.pass_rate, result.records_failed_sample)
```

```python tests
def test_evaluated():
    "the two UNKNOWN rows are skipped"
    assert result.records_evaluated == 4, f"records_evaluated is {result.records_evaluated}. Expected 4: the UNKNOWN rows must be skipped."

def test_pass_rate():
    "3 of 4 references pass"
    assert result.pass_rate == 0.75, f"The pass rate is {result.pass_rate}. Expected 0.75."

def test_sample():
    "only C2 is a duplicate"
    assert result.records_failed_sample == [{"ref": "C2"}], f"The failed sample is {result.records_failed_sample}. Expected [{{'ref': 'C2'}}]."
```

```hint
Every rule has the same parameter for values that mean "missing".
```

```python solution
refs = pd.DataFrame({"ref": ["C1", "C2", "UNKNOWN", "UNKNOWN", "C3", "C2"]})

rule = ValuesAreUnique(field="ref", na_values="UNKNOWN")
result = rule.evaluate(refs)
print(result.pass_rate, result.records_failed_sample)
```

---

## Scenario: uniqueness drops overnight

You run a uniqueness rule on `order_id` every morning. For three months the pass rate was 1.0 and about 20,000 records were evaluated each day.

This morning:

| measurement | pass_rate | records_evaluated |
|---|---|---|
| yesterday | 1.0 | 20,113 |
| today | 0.5 | 40,226 |

What do you do next?

```choice
- Add `df.drop_duplicates()` before the rule runs, so the pass rate returns to 1.0
  : This hides the problem. The rule exists to report duplicates. Removing them first makes the measurement useless.
- Change the rule to measure completeness instead
  : Completeness does not detect duplicates. The evidence is about repeated values.
+ Check whether the supplier sent every record twice, for example the same file loaded two times
  : A pass rate of exactly 0.5 with twice the usual record count means each value occurs twice: one copy passes, one fails. The usual cause is a repeated load or a repeated file upstream.
- Ignore it, because 0.5 is still a reasonable score
  : The change from 1.0 to 0.5 in one day, with the record count doubled, is strong evidence of a pipeline problem.
```

---

## Scenario: completeness is perfect, but users complain

A completeness rule on `phone` has a pass rate of 1.0 every day. A team that uses the data says that many records have no phone number.

You run `df["phone"].value_counts().head(3)`:

```
phone
                 41250
01632 960001         3
01632 960002         2
```

What is the most likely explanation?

```choice
+ The missing phone numbers are empty strings, and the rule does not list `""` in `na_values`
  : The most common value is blank text. An empty string is not null, so the rule counts it as present. Add `na_values=[""]` (and any other blank forms that the data uses).
- The completeness rule has a bug, because it must count blanks as missing
  : The rule works as documented: only null values are missing by default. You decide which other values mean "missing".
- The users are wrong, because the rule says 1.0
  : The value counts show 41,250 records with no visible phone number. The rule measures what you told it to measure.
```

---

## Puzzle: scores with -1

In the `score` column, `-1` means "no score". Finish the function `check_scores(data)`. It returns two results, in this order:

1. completeness of `score`
2. uniqueness of `score`

Both rules must treat `-1` as missing.

```python exercise
def check_scores(data):
    completeness = ValuesAreComplete(field="score", na_values=-1).evaluate(data)
    uniqueness = ValuesAreUnique(field="score").evaluate(data)
    return completeness, uniqueness

scores = pd.DataFrame({"score": [10, -1, 20, -1, 10, None]})
c, u = check_scores(scores)
print("completeness:", c.pass_rate, " uniqueness:", u.pass_rate)
```

```python tests
def _data():
    return pd.DataFrame({"score": [10, -1, 20, -1, 10, None]})

def test_completeness():
    "completeness is 3/6: -1 and None are missing"
    c, u = check_scores(_data())
    assert abs(c.pass_rate - 0.5) < 1e-9, f"Completeness is {c.pass_rate}. Expected 0.5."

def test_uniqueness_evaluated():
    "uniqueness evaluates only the 3 real scores"
    c, u = check_scores(_data())
    assert u.records_evaluated == 3, f"Uniqueness evaluated {u.records_evaluated} records. Expected 3: -1 and None must be skipped."

def test_uniqueness_rate():
    "uniqueness is 2/3: the second 10 fails"
    c, u = check_scores(_data())
    assert abs(u.pass_rate - 2 / 3) < 1e-9, f"Uniqueness is {u.pass_rate}. Expected 2/3."

def test_other_data():
    "works on other data"
    c, u = check_scores(pd.DataFrame({"score": [-1, -1, 5]}))
    assert (c.pass_rate, u.pass_rate) == (1 / 3, 1.0), f"Got ({c.pass_rate}, {u.pass_rate}) for [-1, -1, 5]. Expected (1/3, 1.0)."
```

```hint
One of the two rules does not know that `-1` means "missing".
```

```python solution
def check_scores(data):
    completeness = ValuesAreComplete(field="score", na_values=-1).evaluate(data)
    uniqueness = ValuesAreUnique(field="score", na_values=-1).evaluate(data)
    return completeness, uniqueness

scores = pd.DataFrame({"score": [10, -1, 20, -1, 10, None]})
c, u = check_scores(scores)
print("completeness:", c.pass_rate, " uniqueness:", u.pass_rate)
```

---

## Recap

- A rule's pass rate is `records_passed / records_evaluated`, from 0 to 1.
- `evaluate(df)` returns a result with `pass_rate`, `records_evaluated`, `records_passed`, `records_failed_ids` (index labels) and `records_failed_sample`.
- `ValuesAreUnique` passes the first copy of a value and fails the later copies.
- `ValuesAreComplete` counts null values as failures. Every other rule skips null values.
- `na_values` turns special values such as `"N/A"`, `""` or `-1` into null before the rule runs. The match is exact.
- If no record is evaluated, the pass rate is `None`.

The next lesson covers lists, numerical ranges and regular expressions.
