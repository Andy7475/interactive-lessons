---
title: Dates and times
description: Timeliness rules with fixed and relative time windows, midnight boundaries, time zones, day-first dates and time delta formats.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
from datetime import datetime, timedelta, timezone
import pandas as pd
from gchq_data_quality import ValuesMatchStaticTimeBounds, ValuesMatchRelativeTimeBounds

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

## A fixed time window

The setup is the same as in lesson 1, with these imports:

```python
from datetime import datetime, timedelta, timezone
from gchq_data_quality import ValuesMatchStaticTimeBounds, ValuesMatchRelativeTimeBounds
```

Timeliness rules check that a date is inside a time window. `ValuesMatchStaticTimeBounds` uses a fixed `start_date` and `end_date`. A value passes if `start_date <= value <= end_date`. Both limits are inclusive. You can leave out one of the two limits, but not both.

The limits can be strings or `datetime` objects.

```python example
rule = ValuesMatchStaticTimeBounds(field="date", start_date="2023-01-01", end_date=datetime(2023, 6, 1))
r = rule.evaluate(df)
print(r.pass_rate, r.records_failed_sample)
print("start_date is stored as", rule.start_date)
```

The rule stores `start_date` as a `datetime` in UTC. The next steps explain why.

---

## Predict: the last day

```python
times = pd.DataFrame({"t": [datetime(2023, 6, 1, 0, 0), datetime(2023, 6, 1, 12, 0)]})
rule = ValuesMatchStaticTimeBounds(field="t", start_date="2023-01-01", end_date="2023-06-01")
```

Which values pass?

```choice
- Both, because both are on 1 June 2023
  : A date with no time means midnight at the start of that day. 12:00 on 1 June is later than `2023-06-01 00:00`.
+ Only the value at 00:00
  : `"2023-06-01"` becomes `2023-06-01 00:00:00`. The limit is inclusive, so 00:00 passes. 12:00 is after the limit.
- Neither, because the end limit is exclusive
  : Both limits are inclusive. A value equal to `end_date` passes.
```

---

## Exercise: the whole of 2023

The rule must accept every time in 2023, including 18:30 on 31 December. It must reject times in 2024. Change `end_date`.

```python exercise
events = pd.DataFrame({"t": [datetime(2023, 12, 31, 18, 30), datetime(2024, 1, 1, 6, 0), datetime(2023, 6, 1)]})

rule = ValuesMatchStaticTimeBounds(field="t", start_date="2023-01-01", end_date="2023-12-31")
r = rule.evaluate(events)
print(r.pass_rate, r.records_failed_ids)
```

```python tests
def test_last_evening():
    "18:30 on 31 December 2023 passes"
    t = pd.DataFrame({"t": [datetime(2023, 12, 31, 18, 30)]})
    assert rule.evaluate(t).pass_rate == 1.0, f"18:30 on 31 December fails. end_date is {rule.end_date}."

def test_2024_fails():
    "06:00 on 1 January 2024 fails"
    t = pd.DataFrame({"t": [datetime(2024, 1, 1, 6, 0)]})
    assert rule.evaluate(t).pass_rate == 0.0, f"06:00 on 1 January 2024 passes. end_date is {rule.end_date}."
```

```hint
`"2023-12-31"` means 00:00 at the start of 31 December.
```

```hint
Give the end time too, for example `"2023-12-31 23:59:59.999999"`.
```

```python solution
events = pd.DataFrame({"t": [datetime(2023, 12, 31, 18, 30), datetime(2024, 1, 1, 6, 0), datetime(2023, 6, 1)]})

rule = ValuesMatchStaticTimeBounds(field="t", start_date="2023-01-01", end_date="2023-12-31 23:59:59.999999")
r = rule.evaluate(events)
print(r.pass_rate, r.records_failed_ids)
```

`end_date="2024-01-01"` also passes these tests, but it accepts exactly `2024-01-01 00:00:00`.

---

## Time zones

The rule converts every value and every limit to UTC before it compares them:

- A value with a time zone or a UTC offset, such as `2023-01-01T10:00-05:00`, is converted to UTC.
- A value with no time zone is treated as UTC.

`datetime.now()` gives local time with no time zone. In the United Kingdom in summer, that is one hour ahead of UTC, but the rule treats it as UTC. Use `datetime.now(timezone.utc)`.

```python
times = pd.DataFrame({"t": ["2023-01-01T10:00+00:00", "2023-01-01T10:00-05:00", "2023-01-01 10:00"]})
rule = ValuesMatchStaticTimeBounds(field="t", start_date="2023-01-01T00:00", end_date="2023-01-01T12:00")
```

Which value fails?

```choice
- `2023-01-01 10:00`, because it has no time zone
  : A value with no time zone is treated as UTC, so it is 10:00 UTC and passes.
+ `2023-01-01T10:00-05:00`
  : 10:00 at UTC minus 5 hours is 15:00 UTC. That is after the 12:00 UTC limit.
- None of them, because all three show 10:00
  : The rule compares times in UTC, not the clock times written in the text.
```

```python example
times = pd.DataFrame({"t": ["2023-01-01T10:00+00:00", "2023-01-01T10:00-05:00", "2023-01-01 10:00"]})
rule = ValuesMatchStaticTimeBounds(field="t", start_date="2023-01-01T00:00", end_date="2023-01-01T12:00")
print(rule.evaluate(times).records_failed_sample)
```

---

## Day first or month first

Text such as `05/01/2023` is ambiguous. By default, pandas reads it as month first: 1 May 2023. For day-first dates, as used in the United Kingdom, pass `dayfirst=True`.

```python
uk = pd.DataFrame({"d": ["05/01/2023", "13/01/2023"]})
rule = ValuesMatchStaticTimeBounds(field="d", start_date="2023-01-01", end_date="2023-01-31")
```

The two dates are 5 January and 13 January, written day first. What pass rate does the rule give without `dayfirst=True`?

```choice
- 1.0
  : Without `dayfirst=True`, `05/01/2023` is read as 1 May, which is outside January.
+ 0.5
  : `05/01/2023` is read as 1 May and fails. `13/01/2023` cannot be month first, because there is no month 13, so pandas reads it as 13 January, with a warning.
- 0.0
  : pandas reads `13/01/2023` as 13 January, because month 13 does not exist.
```

```python example
uk = pd.DataFrame({"d": ["05/01/2023", "13/01/2023"]})
for first in [False, True]:
    rule = ValuesMatchStaticTimeBounds(field="d", start_date="2023-01-01", end_date="2023-01-31", dayfirst=first)
    print("dayfirst =", first, "->", rule.evaluate(uk).pass_rate)
```

A mix of formats in one column gives wrong results without an error. Convert dates to ISO 8601 (`2023-01-05`) when you load the data, if you can.

---

## Text that is not a date

The rule converts the column to dates. A value that cannot be converted becomes null. A null value is skipped, so it does not fail. The rule prints a warning. This is the same behaviour as text in a range rule (lesson 2).

```python example
data = pd.DataFrame({"d": ["2023-02-01", "not a date", None]})
r = ValuesMatchStaticTimeBounds(field="d", start_date="2023-01-01").evaluate(data)
print(r.pass_rate, r.records_evaluated)
```

---

## A window relative to a reference

`ValuesMatchRelativeTimeBounds` uses a window around a reference date:

- start of the window = reference + `start_timedelta`
- end of the window = reference + `end_timedelta`

A negative time delta is before the reference. A positive time delta is after it. Both limits are inclusive.

```mermaid
flowchart LR
    s["reference - 3 days"] --- r["reference"] --- e["reference + 0 days"]
```

```python
values = pd.DataFrame({"d": ["2024-02-25", "2024-02-26", "2024-02-29 23:00", "2024-03-01", "2024-03-01 09:00"]})
rule = ValuesMatchRelativeTimeBounds(field="d", reference_date="2024-03-01", start_timedelta="-3d", end_timedelta="0d")
```

2024 is a leap year. Which rows fail?

```choice
- Rows 0 and 1
  : Row 4 also fails. `end_timedelta="0d"` puts the end of the window at `2024-03-01 00:00`, and 09:00 is after it.
+ Rows 0, 1 and 4
  : The window is from `2024-02-27 00:00` to `2024-03-01 00:00`. February 2024 has 29 days. 25 and 26 February are before the window. 09:00 on 1 March is after it.
- Rows 0 and 4
  : 26 February is before 27 February, the start of the window.
```

```python example
values = pd.DataFrame({"d": ["2024-02-25", "2024-02-26", "2024-02-29 23:00", "2024-03-01", "2024-03-01 09:00"]})
rule = ValuesMatchRelativeTimeBounds(field="d", reference_date="2024-03-01", start_timedelta="-3d", end_timedelta="0d")
print(rule.evaluate(values).records_failed_ids)
```

---

## Writing a time delta

The package reads time deltas with pydantic. In version 1.2.2 these forms work:

| Form | Example | Meaning |
|---|---|---|
| `timedelta` object | `timedelta(hours=6)` | 6 hours |
| days with `d` | `"5d"`, `"-3d"`, `"0d"` | 5 days, 3 days before, 0 |
| ISO 8601 duration | `"P2D"`, `"PT6H"`, `"-PT30M"` | 2 days, 6 hours, 30 minutes before |
| clock time | `"01:30:00"` | 1 hour 30 minutes |

Some forms in the package documentation do not work in version 1.2.2: `"6h"` and `"+6h"` raise a validation error. Two forms give results that you may not expect: `"P1M"` is 30 days and `"P1Y"` is 365 days. An integer is a number of **seconds**: `end_timedelta=5` is 5 seconds.

Which `end_timedelta` gives a window that ends 36 hours after the reference?

```choice
- "36h"
  : In version 1.2.2 this raises a validation error. Only the unit `d` works in this short form.
+ "PT36H"
  : This is an ISO 8601 duration of 36 hours. `timedelta(hours=36)` also works.
- 36
  : An integer is a number of seconds, so this is 36 seconds.
- "1.5d"
  : The short form does not accept decimals. Use `"PT36H"` or `timedelta(hours=36)`.
```

```python example
for value in ["5d", "PT36H", "P1M", 36]:
    rule = ValuesMatchRelativeTimeBounds(field="d", reference_date="2024-01-01", end_timedelta=value)
    print(repr(value), "->", rule.end_timedelta)

for value in ["36h", "1.5d"]:
    try:
        ValuesMatchRelativeTimeBounds(field="d", reference_date="2024-01-01", end_timedelta=value)
    except Exception as e:
        print(repr(value), "->", type(e).__name__)
```

---

## A reference date in each row

With `reference_column`, each row uses the date in another column of the same row as its reference. Use either `reference_date` or `reference_column`, not both.

## Exercise: ship within 2 days

Rule: an order ships at the time it is ordered or up to 2 days later. The starter has the window on the wrong side of the reference. Fix it.

```python exercise
orders = pd.DataFrame({
    "ordered": ["2024-03-01", "2024-03-01 10:00", "2024-03-02", "2024-03-05"],
    "shipped": ["2024-03-02", "2024-03-04", "2024-03-01", "2024-03-07"],
})

rule = ValuesMatchRelativeTimeBounds(
    field="shipped", reference_column="ordered", start_timedelta="-2d", end_timedelta="0d"
)
r = rule.evaluate(orders)
print(r.pass_rate, r.records_failed_ids)
```

```python tests
def test_failed_rows():
    "rows 1 and 2 fail"
    assert r.records_failed_ids == [1, 2], f"The failed rows are {r.records_failed_ids}. Expected [1, 2]: row 1 ships too late, row 2 ships before the order."

def test_exactly_two_days():
    "a shipment exactly 2 days later passes"
    t = pd.DataFrame({"ordered": ["2024-01-01 08:00"], "shipped": ["2024-01-03 08:00"]})
    assert rule.evaluate(t).pass_rate == 1.0, "A shipment exactly 2 days after the order fails."
```

```hint
"Up to 2 days later" means the window starts at the reference and ends after it.
```

```python solution
orders = pd.DataFrame({
    "ordered": ["2024-03-01", "2024-03-01 10:00", "2024-03-02", "2024-03-05"],
    "shipped": ["2024-03-02", "2024-03-04", "2024-03-01", "2024-03-07"],
})

rule = ValuesMatchRelativeTimeBounds(
    field="shipped", reference_column="ordered", start_timedelta="0d", end_timedelta="2d"
)
r = rule.evaluate(orders)
print(r.pass_rate, r.records_failed_ids)
```

---

## Scenario: a score that falls every day

A rule checks that `last_updated` is within 30 days before the reference:

```python
rule = ValuesMatchRelativeTimeBounds(field="last_updated", start_timedelta="-30d", end_timedelta="0d")
```

You run it every day on a table that nobody has changed for a week. The pass rate falls a little each day. The console shows:

```
UserWarning: No reference_date or reference_column given; defaulting to a reference_date of 'now'
```

What is happening?

```choice
- The table is changing without anyone knowing
  : The table has not changed. The window has changed.
+ The reference is the time when the rule object is created, so the window moves forward each day
  : With no `reference_date` and no `reference_column`, the rule uses the current UTC time. Each day, more rows are older than 30 days. For a freshness check this can be what you want. For a result that you can reproduce, set `reference_date`.
- The rule has a bug, because the pass rate must be stable
  : The rule works as documented. The warning tells you which reference it uses.
```

---

## Puzzle: incident reports

Each incident must be reported no earlier than the time it occurred and at most 6 hours later. The dates are written day first, in UK format. Fix the rule. The starter has two problems.

```python exercise
incidents = pd.DataFrame({
    "occurred": ["03/02/2024 22:00", "05/02/2024 09:00", "07/02/2024 14:00", "10/02/2024 08:00"],
    "reported": ["04/02/2024 02:30", "05/02/2024 16:00", "07/02/2024 13:00", "10/02/2024 13:59"],
})

rule = ValuesMatchRelativeTimeBounds(
    field="reported", reference_column="occurred", start_timedelta="0d", end_timedelta="1d"
)
r = rule.evaluate(incidents)
print(r.pass_rate, r.records_failed_ids)
```

```python tests
def test_failed_rows():
    "row 1 (7 hours) and row 2 (reported before it occurred) fail"
    assert r.records_failed_ids == [1, 2], f"The failed rows are {r.records_failed_ids}. Expected [1, 2]."

def test_day_first():
    "01/02/2024 23:00 to 02/02/2024 03:00 is 4 hours and passes"
    t = pd.DataFrame({"occurred": ["01/02/2024 23:00"], "reported": ["02/02/2024 03:00"]})
    assert rule.evaluate(t).pass_rate == 1.0, "A report 4 hours after the incident fails. Are the dates read day first?"

def test_seven_hours():
    "a report 7 hours later fails"
    t = pd.DataFrame({"occurred": ["01/02/2024 08:00"], "reported": ["01/02/2024 15:00"]})
    assert rule.evaluate(t).pass_rate == 0.0, "A report 7 hours after the incident passes. Check end_timedelta."
```

```hint
One problem is the length of the window. The other is how the text dates are read.
```

```hint
Use `end_timedelta="PT6H"` (not `"6h"`) and `dayfirst=True`.
```

```python solution
incidents = pd.DataFrame({
    "occurred": ["03/02/2024 22:00", "05/02/2024 09:00", "07/02/2024 14:00", "10/02/2024 08:00"],
    "reported": ["04/02/2024 02:30", "05/02/2024 16:00", "07/02/2024 13:00", "10/02/2024 13:59"],
})

rule = ValuesMatchRelativeTimeBounds(
    field="reported", reference_column="occurred", start_timedelta="0d", end_timedelta="PT6H", dayfirst=True
)
r = rule.evaluate(incidents)
print(r.pass_rate, r.records_failed_ids)
```

---

## Recap

- `ValuesMatchStaticTimeBounds` uses fixed limits. Both limits are inclusive. A date with no time is midnight at the start of that day.
- All values and limits are converted to UTC. A value with no time zone is treated as UTC.
- Use `dayfirst=True` for dates such as `05/01/2023` that mean 5 January.
- Text that is not a date becomes null and is skipped, with a warning.
- `ValuesMatchRelativeTimeBounds` uses reference + `start_timedelta` to reference + `end_timedelta`. Negative is before the reference.
- Use `timedelta` objects, `"Nd"`, or ISO 8601 durations such as `"PT6H"`. An integer is seconds.
- With no reference, the rule uses the current time.

The next lesson runs many rules together and loads them from YAML files.
