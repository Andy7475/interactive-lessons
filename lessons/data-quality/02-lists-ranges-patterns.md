---
title: Lists, ranges and patterns
description: Allowed values with ValuesMatchList, numerical ranges, regular expressions, and what happens to values that cannot be converted.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
import io
from datetime import datetime
import pandas as pd
from gchq_data_quality import ValuesMatchList, ValuesMatchNumericalRange, ValuesMatchRegex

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

## Is the value allowed?

The setup is the same as in lesson 1, with different imports:

```python
import io
from gchq_data_quality import ValuesMatchList, ValuesMatchNumericalRange, ValuesMatchRegex
```

`df` is the members table from lesson 1.

This lesson covers three questions about one value:

| Question | Rule | Default dimension |
|---|---|---|
| Is the value in a list of allowed values? | `ValuesMatchList` | Accuracy |
| Is the number between a minimum and a maximum? | `ValuesMatchNumericalRange` | Validity |
| Does the text match a pattern? | `ValuesMatchRegex` | Validity |

The club allows the categories A, B, C and D:

```python example
rule = ValuesMatchList(field="category", valid_values=["A", "B", "C", "D"])
r = rule.evaluate(df)
print(r.pass_rate, r.records_failed_sample)
```

A check against an authoritative list cannot prove that a value is correct. A member in category B can be in category C in reality. But a value that is not in the list must be wrong. The package uses the Accuracy dimension for list checks, to keep them separate from format checks.

---

## Predict: exact matches

```python
data = pd.DataFrame({"c": ["A", "b", "B ", None]})
r = ValuesMatchList(field="c", valid_values=["A", "B"]).evaluate(data)
```

What is `r.pass_rate`?

```choice
- 1.0
  : This assumes that the comparison ignores case and spaces. It does not. `"b"` and `"B "` are different from `"B"`.
- 0.25
  : This counts `None` as a failure. List rules skip null values, so 3 records are evaluated.
+ 1/3
  : The rule compares each value exactly with each item in the list. Only `"A"` matches. `"b"` has the wrong case and `"B "` has a trailing space.
- 0.5
  : Only `"A"` passes, and the rule evaluates 3 records, not 2.
```

The comparison also checks the type. The string `"3"` is not equal to the integer `3`:

```python example
data = pd.DataFrame({"n": [1, 2, "3"]})
r = ValuesMatchList(field="n", valid_values=[1, 2, 3]).evaluate(data)
print(r.pass_rate, r.records_failed_sample)
```

---

## A list of forbidden values

With `inverse=True`, the list holds values that are **not** allowed. A value passes if it is not in the list.

```python example
rule = ValuesMatchList(field="category", valid_values=["X"], inverse=True)
r = rule.evaluate(df)
print(r.pass_rate, r.records_failed_sample)
```

---

## Exercise: country codes

The `country` column must contain one of `"GB"`, `"FR"` or `"DE"`. The value `"XX"` means "country not known", so it must count as missing, not as a failure. A lower-case code such as `"gb"` is a real error and must fail.

Change the rule.

```python exercise
countries = pd.DataFrame({"country": ["GB", "gb", "FR", "XX", None, "DE"]})

rule = ValuesMatchList(field="country", valid_values=["GB", "FR", "DE"])
r = rule.evaluate(countries)
print(r.pass_rate, r.records_evaluated, r.records_failed_sample)
```

```python tests
def test_evaluated():
    "XX and None are skipped"
    assert r.records_evaluated == 4, f"records_evaluated is {r.records_evaluated}. Expected 4: XX must count as missing."

def test_lowercase_fails():
    "gb still fails"
    assert r.records_failed_sample == [{"country": "gb"}], f"The failed sample is {r.records_failed_sample}. Expected only 'gb'."

def test_pass_rate():
    "3 of 4 pass"
    assert r.pass_rate == 0.75, f"The pass rate is {r.pass_rate}. Expected 0.75."
```

```hint
Lesson 1 showed how to make a value count as missing.
```

```hint
Add `na_values="XX"`. Do not add `"gb"` to the list of valid values: it is a real error.
```

```python solution
countries = pd.DataFrame({"country": ["GB", "gb", "FR", "XX", None, "DE"]})

rule = ValuesMatchList(field="country", valid_values=["GB", "FR", "DE"], na_values="XX")
r = rule.evaluate(countries)
print(r.pass_rate, r.records_evaluated, r.records_failed_sample)
```

---

## Numerical ranges

`ValuesMatchNumericalRange` checks `min_value <= value <= max_value`. Both limits are inclusive. If you leave out a limit, the rule uses minus infinity or infinity.

```python example
rule = ValuesMatchNumericalRange(field="age", min_value=1, max_value=120)
r = rule.evaluate(df)
print("1 to 120:      ", r.pass_rate, r.records_failed_sample)

no_min = ValuesMatchNumericalRange(field="age", max_value=150)
print("min_value is", no_min.min_value)
print("no minimum:    ", no_min.evaluate(df).pass_rate)
```

---

## Predict: the edges of a range

```python
ages = pd.DataFrame({"age": [0, 1, 120, 121, None]})
r = ValuesMatchNumericalRange(field="age", min_value=1, max_value=120).evaluate(ages)
```

What is `r.pass_rate`?

```choice
- 0.0
  : This treats both limits as exclusive. Both limits are inclusive, so 1 and 120 pass.
+ 0.5
  : `None` is skipped, so 4 records are evaluated. 1 and 120 pass because the limits are inclusive. 0 and 121 fail.
- 0.4
  : This counts `None` as a failure. Range rules skip null values.
- 0.75
  : This counts only one of 0 and 121 as a failure. 0 is below 1 and 121 is above 120, so both fail.
```

---

## Text in a number column

Before it compares, the range rule converts the column to numbers with `pd.to_numeric(..., errors="coerce")`. A value that is not a number becomes null. A null value is **skipped**, so it does not fail. The rule prints a warning when this happens.

```python example
ages = pd.DataFrame({"age": [30, "abc", -5, "40", 120]})
r = ValuesMatchNumericalRange(field="age", min_value=0, max_value=120).evaluate(ages)
print(r.pass_rate, r.records_evaluated, r.records_failed_sample)
```

`"40"` converts to 40 and passes. `"abc"` becomes null and is skipped.

What is a safe way to also detect `"abc"`?

```choice
- Nothing is needed, because the warning is enough
  : The warning goes to the console. It is not in the result or in the report, so a scheduled job does not record it.
+ Add a second rule that checks the format, for example `ValuesMatchRegex` with `^-?\d+$`
  : The regex rule works on the text, so `"abc"` fails it. The range rule then reports the range, and the regex rule reports the format.
- Set `min_value=None`
  : The limits do not affect the conversion. `"abc"` is still null and skipped.
```

---

## Regular expressions

`ValuesMatchRegex` checks each value against a regular expression. The rule converts each value to a string, then uses pandas `Series.str.match`.

`str.match` matches from the **start** of the string. It does not require the match to reach the **end**. So a pattern without `$` passes values that have extra text at the end.

```python example
emails = pd.DataFrame({"email": ["x@y.com", "x@y.com.evil"]})

loose = ValuesMatchRegex(field="email", regex_pattern=r"[a-z]+@[a-z]+\.com")
print("no anchors:", loose.evaluate(emails).records_failed_sample)

strict = ValuesMatchRegex(field="email", regex_pattern=r"^[a-z]+@[a-z]+\.com$")
print("^ and $:   ", strict.evaluate(emails).records_failed_sample)
```

Without `$`, `"x@y.com.evil"` passes, because the pattern matches its first 7 characters. With `$`, it fails.

---

## Predict: a pattern without `^`

The pattern `example` is checked against `"john@example.com"` and `"example.org"`. Which values pass?

```choice
- Both, because both contain "example"
  : That is the behaviour of `re.search` and `str.contains`. `str.match` must match at the start of the value.
+ Only "example.org"
  : `str.match` behaves as if the pattern starts with `^`. `"john@example.com"` does not start with `example`.
- Neither, because the pattern has no `$`
  : The pattern does not need `$` to match. Without `$`, extra text after the match is allowed.
```

So `^` at the start of a pattern does not change the result in this package. Write it anyway: it makes the intent clear, and the pattern then behaves the same in other tools. `$` at the end does change the result.

---

## Exercise: order numbers

A valid order number is `ORD-` followed by exactly 5 digits, and nothing else. The current pattern passes `"ORD-123456"` and `"ORD-12345 "` (with a trailing space). Fix the pattern.

```python exercise
orders = pd.DataFrame({"order": ["ORD-12345", "ORD-123456", "ord-12345", "XORD-12345", "ORD-1234", "ORD-12345 "]})

rule = ValuesMatchRegex(field="order", regex_pattern=r"ORD-\d{5}")
r = rule.evaluate(orders)
print(r.pass_rate, r.records_failed_ids)
```

```python tests
def test_failed_rows():
    "only row 0 passes"
    assert r.records_failed_ids == [1, 2, 3, 4, 5], f"The failed rows are {r.records_failed_ids}. Expected [1, 2, 3, 4, 5]."

def test_other_values():
    "the pattern accepts ORD-00001 and rejects ORD-00001X"
    t = pd.DataFrame({"order": ["ORD-00001", "ORD-00001X"]})
    res = ValuesMatchRegex(field="order", regex_pattern=rule.regex_pattern).evaluate(t)
    assert res.records_failed_ids == [1], f"For ['ORD-00001', 'ORD-00001X'] the failed rows are {res.records_failed_ids}. Expected [1]."
```

```hint
Which values pass now that should fail? What do they have after the 5 digits?
```

```hint
Add `$` at the end of the pattern, so the 5 digits must be the end of the value.
```

```python solution
orders = pd.DataFrame({"order": ["ORD-12345", "ORD-123456", "ord-12345", "XORD-12345", "ORD-1234", "ORD-12345 "]})

rule = ValuesMatchRegex(field="order", regex_pattern=r"^ORD-\d{5}$")
r = rule.evaluate(orders)
print(r.pass_rate, r.records_failed_ids)
```

---

## Scenario: branch codes all fail

Branch codes are 4 digits, for example `0042` or `1234`. One row in the CSV file has no branch code. You load the file and check the codes:

```python
branches = pd.read_csv("branches.csv")
rule = ValuesMatchRegex(field="branch", regex_pattern=r"^\d{4}$")
```

The pass rate is 0.0. The failed sample is:

```
[{'branch': '1234.0'}, {'branch': '5678.0'}, {'branch': '42.0'}]
```

What do you do?

```choice
- Change the pattern to `^\d{1,4}\.0$`
  : The pattern then matches the damaged values. `42.0` would still pass, but the real code is `0042`. The data is wrong, not the pattern.
- Remove the empty rows from the file
  : The empty row is the reason why pandas uses float, but removing it changes the data you measure. Missing codes are a completeness question.
+ Read the column as text: `pd.read_csv("branches.csv", dtype={"branch": str})`
  : pandas read the codes as numbers. A column of integers with a missing value becomes float, so `1234` is stored as `1234.0`. Reading numbers also removes leading zeros: `0042` becomes `42`. Read code columns as text.
```

Run both versions:

```python example
csv_text = "branch,name\n1234,North\n5678,South\n,East\n0042,West\n"

as_numbers = pd.read_csv(io.StringIO(csv_text))
as_text = pd.read_csv(io.StringIO(csv_text), dtype={"branch": str})

rule = ValuesMatchRegex(field="branch", regex_pattern=r"^\d{4}$")
print("numbers:", as_numbers["branch"].tolist(), rule.evaluate(as_numbers).pass_rate)
print("text:   ", as_text["branch"].tolist(), rule.evaluate(as_text).pass_rate)
```

---

## Puzzle: three checks on one table

Finish `check_people(data)`. It returns a list of three results, in this order:

1. `age` is from 0 to 120. The value `-1` means "age not known".
2. `email` matches `<text>@<text>.<two or more lower-case letters>`, with no spaces and nothing after the last part.
3. `category` is one of A, B, C or D.

The starter code has two bugs.

```python exercise
def check_people(data):
    age = ValuesMatchNumericalRange(field="age", min_value=0, max_value=120)
    email = ValuesMatchRegex(field="email", regex_pattern=r"^[^@\s]+@[^@\s]+\.[a-z]{2,}")
    category = ValuesMatchList(field="category", valid_values=["A", "B", "C", "D"])
    return [rule.evaluate(data) for rule in (age, email, category)]

people = pd.DataFrame({
    "age": [34, -1, 130, 0, 57],
    "email": ["a@example.com", "b@example.com x", "c@example", None, "d@example.org"],
    "category": ["A", "B", "X", "A", None],
})
for r in check_people(people):
    print(r.field, r.pass_rate, r.records_evaluated)
```

```python tests
def _people():
    return pd.DataFrame({
        "age": [34, -1, 130, 0, 57],
        "email": ["a@example.com", "b@example.com x", "c@example", None, "d@example.org"],
        "category": ["A", "B", "X", "A", None],
    })

def test_age():
    "age: -1 is skipped and 130 fails"
    r = check_people(_people())[0]
    assert (r.records_evaluated, r.pass_rate) == (4, 0.75), f"age: evaluated {r.records_evaluated}, pass rate {r.pass_rate}. Expected 4 and 0.75."

def test_email():
    "email: trailing text fails"
    r = check_people(_people())[1]
    assert r.pass_rate == 0.5, f"email pass rate is {r.pass_rate}. Expected 0.5: 'b@example.com x' and 'c@example' fail."

def test_category():
    "category: X fails"
    r = check_people(_people())[2]
    assert r.pass_rate == 0.75, f"category pass rate is {r.pass_rate}. Expected 0.75."
```

```hint
One rule needs `na_values`. One pattern does not stop at the end of the value.
```

```python solution
def check_people(data):
    age = ValuesMatchNumericalRange(field="age", min_value=0, max_value=120, na_values=-1)
    email = ValuesMatchRegex(field="email", regex_pattern=r"^[^@\s]+@[^@\s]+\.[a-z]{2,}$")
    category = ValuesMatchList(field="category", valid_values=["A", "B", "C", "D"])
    return [rule.evaluate(data) for rule in (age, email, category)]

people = pd.DataFrame({
    "age": [34, -1, 130, 0, 57],
    "email": ["a@example.com", "b@example.com x", "c@example", None, "d@example.org"],
    "category": ["A", "B", "X", "A", None],
})
for r in check_people(people):
    print(r.field, r.pass_rate, r.records_evaluated)
```

---

## Recap

- `ValuesMatchList` compares values exactly, including case, spaces and type. `inverse=True` makes the list a list of forbidden values.
- `ValuesMatchNumericalRange` limits are inclusive. A missing limit means no limit.
- The range rule converts text to numbers. Text that is not a number becomes null and is skipped, with only a warning. Add a format rule if you need to detect it.
- `ValuesMatchRegex` uses `str.match`: the match starts at the beginning of the value but can stop before the end. End patterns with `$`.
- The regex rule converts values to strings. Read code and ID columns as text, so that `1234` does not become `"1234.0"` and `0042` keeps its zeros.

The next lesson covers rules that use more than one column.
