---
title: Rules across columns
description: Consistency rules with ValuesMatchExpression, if/then rules, skip_if_null, and the filter parameter.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
from datetime import datetime
import pandas as pd
from gchq_data_quality import ValuesMatchExpression, ValuesMatchList, ValuesMatchRegex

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

## Values that disagree

The setup is the same as in lesson 1, with these imports:

```python
from gchq_data_quality import ValuesMatchExpression, ValuesMatchList, ValuesMatchRegex
```

A start date of 2024-05-10 is valid. An end date of 2024-05-01 is valid. In the same row, the pair is wrong: the end is before the start. Rules on one column cannot detect this.

`ValuesMatchExpression` checks an expression for each row. The expression uses the syntax of pandas `DataFrame.eval`. Its default dimension is Consistency.

This table of bookings has the start and end dates from the example above in row 1:

```python example
bookings = pd.DataFrame({
    "start": [datetime(2024, 5, 1), datetime(2024, 5, 10), datetime(2024, 5, 20)],
    "end": [datetime(2024, 5, 3), datetime(2024, 5, 1), datetime(2024, 5, 20)],
})

rule = ValuesMatchExpression(field="end", expression="`end` >= `start`")
r = rule.evaluate(bookings)
print(r.pass_rate, r.records_failed_ids)
```

Row 1 fails, because its end date is before its start date. Row 2 passes, because the expression uses `>=` and the two dates are equal.

Two rules for expressions:

- Put backticks (`` ` ``) around every column name. The package finds the columns by their backticks. pandas itself needs backticks only for names with spaces, but this package needs them for all names.
- `field` is still required. Use the column that the rule is mainly about. The report groups results by `field`.

You can test an expression on the DataFrame first with `df.eval("...")`.

---

## Predict: no backticks

```python
rule = ValuesMatchExpression(field="age", expression="age > 3")
rule.evaluate(df)
```

What happens?

```choice
- It gives 0.8, the same as `` `age` > 3 ``
  : pandas would accept `age > 3`. The package reads the column names from the backticks first, and it finds none.
+ It raises `ValueError: No columns found in expression`
  : The package extracts column names from the text between backticks. With no backticks it finds no column, so it stops with an error.
- It gives `None`, because no column was found
  : `None` is the pass rate when 0 records are evaluated. Here the rule cannot start, so it raises an error.
```

```python example
try:
    ValuesMatchExpression(field="age", expression="age > 3").evaluate(df)
except ValueError as e:
    print("ValueError:", e)
```

---

## One answer for each row

The expression must give one `True` or `False` for **each row**. An expression that gives one number or one value for the whole column raises an error.

```python example
for expression in ["`score`.mean() > 10", "`score` > `score`.mean()", "abs(`score` - `score`.mean()) <= 3 * `score`.std()"]:
    try:
        r = ValuesMatchExpression(field="score", expression=expression).evaluate(df)
        print(expression, "->", r.pass_rate)
    except Exception as e:
        print(expression, "->", type(e).__name__)
```

`` `score`.mean() > 10 `` compares one number with 10, so it gives one value. `` `score` > `score`.mean() `` compares each row's score with the mean, so it gives one value for each row.

Some examples in the package documentation use whole-column checks such as `` `score`.median() > 60 ``. In version 1.2.2 these raise the error above.

Which expression is valid for `ValuesMatchExpression`?

```choice
- `` `score`.std() < 15 ``
  : `std()` gives one number for the column, so the expression gives one value, not one for each row.
+ `` abs(`score` - `score`.mean()) <= 3 * `score`.std() ``
  : `` `score` - `score`.mean() `` is a value for each row, so the comparison gives one `True` or `False` for each row.
- `` `score` + `age` ``
  : This gives a number for each row, not `True` or `False`. The package raises an error that says the expression is not boolean.
```

---

## If, then

An expression can be a dictionary with the keys `"if"` and `"then"`. The rule evaluates only the rows where `"if"` is true. Of those rows, a row passes if `"then"` is true.

```python
rule = ValuesMatchExpression(
    field="age",
    expression={"if": "`age` < 18", "then": "`category` == 'D'"},
)
```

The ages are `[30, 25, 102, 15, -5]` and the categories are `["A", "B", "C", "D", "X"]`. What are `records_evaluated` and `pass_rate`?

```choice
- 5 and 0.8
  : Rows where `"if"` is false are not evaluated. They do not count as passes.
+ 2 and 0.5
  : Only ages 15 and -5 are below 18. Age 15 has category D and passes. Age -5 has category X and fails.
- 2 and 1.0
  : Age -5 is below 18, and its category is X, not D. That row fails.
```

```python example
rule = ValuesMatchExpression(field="age", expression={"if": "`age` < 18", "then": "`category` == 'D'"})
r = rule.evaluate(df)
print(r.records_evaluated, r.pass_rate, r.records_failed_sample)
```

---

## Exercise: junior members

Rule: a member with `type` equal to `"junior"` must be under 18. The rule must evaluate only juniors, so adults do not count in `records_evaluated`.

The starter expression checks every row and fails every adult. Rewrite it as an if/then rule.

```python exercise
members = pd.DataFrame({"type": ["junior", "adult", "junior", "junior", "adult"], "age": [12, 40, 19, 16, 15]})

rule = ValuesMatchExpression(field="age", expression="(`type` == 'junior') & (`age` < 18)")
r = rule.evaluate(members)
print(r.records_evaluated, r.pass_rate, r.records_failed_sample)
```

```python tests
def test_only_juniors():
    "only the 3 juniors are evaluated"
    assert r.records_evaluated == 3, f"records_evaluated is {r.records_evaluated}. Expected 3: only juniors."

def test_failure():
    "the 19-year-old junior fails"
    assert r.records_failed_sample == [{"type": "junior", "age": 19}], f"The failed sample is {r.records_failed_sample}."
```

```hint
Use a dictionary with the keys `"if"` and `"then"`.
```

```hint
`expression={"if": "`type` == 'junior'", "then": "`age` < 18"}`
```

```python solution
members = pd.DataFrame({"type": ["junior", "adult", "junior", "junior", "adult"], "age": [12, 40, 19, 16, 15]})

rule = ValuesMatchExpression(field="age", expression={"if": "`type` == 'junior'", "then": "`age` < 18"})
r = rule.evaluate(members)
print(r.records_evaluated, r.pass_rate, r.records_failed_sample)
```

---

## Null values in more than one column

Lesson 1 showed that rules skip null values. With more than one column, a row can have a null in some columns and not in others. The parameter `skip_if_null` decides which rows to skip:

| Value | Rows skipped |
|---|---|
| `"any"` | rows with a null in any column that the rule uses |
| `"all"` | rows with a null in every column that the rule uses |
| `"never"` | no rows; null values go into the expression |

The default is `"all"` for `ValuesMatchExpression` and `"any"` for the other rules. `ValuesAreComplete` always uses `"never"`, and you cannot change it.

A comparison with a null value gives null, and the package counts a null result as a failure. So a row that is not skipped and has a null fails.

---

## Predict: the default for expressions

```python
spans = pd.DataFrame({"start": [1, None, None, 4, 2], "end": [2, 5, None, 3, None]})
rule = ValuesMatchExpression(field="end", expression="`start` < `end`")
```

The default `skip_if_null` is `"all"`. What is the pass rate?

```choice
+ 0.25
  : Only row 2 has nulls in both columns, so it is skipped. 4 rows are evaluated. Row 0 passes. Rows 1 and 4 have one null, so the comparison is null and they fail. Row 3 fails because 4 > 3.
- 0.5
  : That is the result with `"any"`, which skips rows 1, 2 and 4.
- 0.2
  : That is the result with `"never"`, which evaluates all 5 rows.
- 1/3
  : Rows 1 and 4 are evaluated with `"all"`, because only one of their two values is null.
```

```python example
spans = pd.DataFrame({"start": [1, None, None, 4, 2], "end": [2, 5, None, 3, None]})
for skip in ["all", "any", "never"]:
    r = ValuesMatchExpression(field="end", expression="`start` < `end`", skip_if_null=skip).evaluate(spans)
    print(skip, r.records_evaluated, r.pass_rate)
```

---

## Exercise: do not count missing values twice

Your team decided: a missing `start` or `end` value is a completeness problem, and completeness rules already report it. The consistency rule must check only rows where both values are present.

Change the rule.

```python exercise
spans = pd.DataFrame({"start": [1, None, None, 4, 2], "end": [2, 5, None, 3, None]})

rule = ValuesMatchExpression(field="end", expression="`start` < `end`")
r = rule.evaluate(spans)
print(r.records_evaluated, r.pass_rate)
```

```python tests
def test_evaluated():
    "only rows 0 and 3 are evaluated"
    assert r.records_evaluated == 2, f"records_evaluated is {r.records_evaluated}. Expected 2."

def test_rate():
    "the pass rate is 0.5"
    assert r.pass_rate == 0.5, f"The pass rate is {r.pass_rate}. Expected 0.5."
```

```hint
Which `skip_if_null` value skips a row if one of its columns is null?
```

```python solution
spans = pd.DataFrame({"start": [1, None, None, 4, 2], "end": [2, 5, None, 3, None]})

rule = ValuesMatchExpression(field="end", expression="`start` < `end`", skip_if_null="any")
r = rule.evaluate(spans)
print(r.records_evaluated, r.pass_rate)
```

---

## Filters

Every rule has a `filter` parameter. A filter is an expression in the same syntax, with backticks. The rule checks only the rows where the filter is true.

The rule does its work in this order:

```mermaid
flowchart TD
    a[Copy the columns that the rule uses] --> b[Convert types, for example to numbers or dates]
    b --> c[Replace na_values with null]
    c --> d[Apply the filter]
    d --> e[Skip rows with null values, by skip_if_null]
    e --> f[Test each remaining row]
```

Because `na_values` comes before the filter, a value in `na_values` is already null when the filter runs. A comparison with null is not true, so the filter removes that row.

```python example
rule = ValuesMatchList(field="category", valid_values=["A", "B", "C", "D"], filter="`score` > 0")
r = rule.evaluate(df)
print(r.records_evaluated, r.pass_rate)
```

The row with category `X` has score `-1`, so the filter removes it.

---

## Exercise: check emails of active members only

The rule must check the email format only for members with `status` equal to `"active"`. The starter code runs, but it evaluates 0 records. Find out why and fix it.

```python exercise
members = pd.DataFrame({
    "status": ["active", "active", "lapsed", "active", None],
    "email": ["a@x.com", "bad", None, "c@y.org", "d@z.com"],
})

rule = ValuesMatchRegex(field="email", regex_pattern=r"^\S+@\S+\.\S+$", filter="`status` == 'Active'")
r = rule.evaluate(members)
print(r.records_evaluated, r.pass_rate)
```

```python tests
def test_evaluated():
    "the 3 active members are evaluated"
    assert r.records_evaluated == 3, f"records_evaluated is {r.records_evaluated}. Expected 3."

def test_rate():
    "2 of 3 active emails pass"
    assert abs(r.pass_rate - 2 / 3) < 1e-9, f"The pass rate is {r.pass_rate}. Expected 2/3."
```

```hint
Compare the text in the filter with the values in the `status` column, letter by letter.
```

```python solution
members = pd.DataFrame({
    "status": ["active", "active", "lapsed", "active", None],
    "email": ["a@x.com", "bad", None, "c@y.org", "d@z.com"],
})

rule = ValuesMatchRegex(field="email", regex_pattern=r"^\S+@\S+\.\S+$", filter="`status` == 'active'")
r = rule.evaluate(members)
print(r.records_evaluated, r.pass_rate)
```

A filter that matches no rows gives a pass rate of `None`. Check `records_evaluated` when a new filter gives `None`.

---

## Scenario: a perfect consistency score

A rule checks that `delivered_at` is after `ordered_at`. It uses the default `skip_if_null="all"`. The dataset has 10,000 orders. The result:

| pass_rate | records_evaluated |
|---|---|
| 1.0 | 120 |

What is the right conclusion?

```choice
- Deliveries are always recorded correctly
  : The pass rate describes only the 120 evaluated rows. It says nothing about the other 9,880 rows.
- The rule is broken, because it must evaluate 10,000 rows
  : The rule skipped some rows on purpose. A row is skipped when all the columns that the rule uses are null.
+ Most rows were skipped, so look at completeness of both columns before you trust the 1.0
  : 9,880 rows were skipped, so in each of them both dates are null. A completeness rule on each date column reports how many are missing. Always read `pass_rate` together with `records_evaluated`.
```

---

## Puzzle: refunds for cancelled orders

Rule: every cancelled order has a refund greater than 0.

- In `refund`, the value `-1` means "refund not yet recorded". It must count as missing.
- A row with a missing value must be skipped, not failed.
- Rows that are not cancelled are not evaluated.

Finish the rule.

```python exercise
orders = pd.DataFrame({
    "status": ["cancelled", "cancelled", "shipped", "cancelled", "cancelled", "cancelled"],
    "refund": [10.0, 0.0, 0.0, -1, None, 25.0],
})

rule = ValuesMatchExpression(
    field="refund",
    expression={"if": "`status` == 'cancelled'", "then": "`refund` > 0"},
)
r = rule.evaluate(orders)
print(r.records_evaluated, r.pass_rate, r.records_failed_sample)
```

```python tests
def test_evaluated():
    "3 cancelled orders with a known refund are evaluated"
    assert r.records_evaluated == 3, f"records_evaluated is {r.records_evaluated}. Expected 3."

def test_failure():
    "only the refund of 0.0 fails"
    assert r.records_failed_sample == [{"status": "cancelled", "refund": 0.0}], f"The failed sample is {r.records_failed_sample}."
```

```hint
You need two more parameters: one for the value `-1`, and one for how null values are skipped.
```

```hint
With the default `"all"`, a row is skipped only if both `status` and `refund` are null. Which value skips a row when `refund` alone is null?
```

```python solution
orders = pd.DataFrame({
    "status": ["cancelled", "cancelled", "shipped", "cancelled", "cancelled", "cancelled"],
    "refund": [10.0, 0.0, 0.0, -1, None, 25.0],
})

rule = ValuesMatchExpression(
    field="refund",
    expression={"if": "`status` == 'cancelled'", "then": "`refund` > 0"},
    na_values=-1,
    skip_if_null="any",
)
r = rule.evaluate(orders)
print(r.records_evaluated, r.pass_rate, r.records_failed_sample)
```

---

## Recap

- `ValuesMatchExpression` checks a pandas `eval` expression for each row. Put backticks around every column name.
- The expression must give one `True` or `False` for each row.
- With `{"if": ..., "then": ...}`, only rows where `"if"` is true are evaluated.
- `skip_if_null` is `"any"`, `"all"` or `"never"`. The default is `"all"` for expressions and `"any"` for other rules. A row that is not skipped and has a null fails.
- Every rule has `filter`. The order is: convert types, replace `na_values`, filter, skip nulls, test.
- Read `pass_rate` together with `records_evaluated`.

The next lesson covers dates and times.
