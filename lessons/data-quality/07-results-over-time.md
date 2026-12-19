---
title: Reading results over time
description: Build a history of reports, combine pass rates correctly, find sudden drops, and read common patterns in a data quality dashboard.
packages: numpy, pandas, pydantic, pyyaml, wheels/gchq_data_quality-1.2.2-py3-none-any.whl
---

```python setup
from tables import print_table
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)
from gchq_data_quality import DataQualityConfig, ValuesAreUnique, ValuesAreComplete

def make_history():
    rows = [
        ("2025-03-03", "email", "Validity", 2, 1),
        ("2025-03-03", "name", "Completeness", 100, 90),
        ("2025-03-03", "phone", "Validity", 100, 30),
        ("2025-03-04", "email", "Validity", 98, 98),
        ("2025-03-04", "name", "Completeness", 100, 60),
        ("2025-03-04", "phone", "Validity", 100, 30),
        ("2025-03-05", "email", "Validity", 0, None),
        ("2025-03-05", "name", "Completeness", 100, 95),
        ("2025-03-05", "phone", "Validity", 100, 30),
    ]
    history = pd.DataFrame(rows, columns=["measurement_time", "field", "data_quality_dimension", "records_evaluated", "records_passed"])
    history["records_passed"] = history["records_passed"].astype("float")
    history["pass_rate"] = history["records_passed"] / history["records_evaluated"].where(history["records_evaluated"] > 0)
    return history

history = make_history()
```

## A history of reports

Every code cell in this lesson runs these lines first:

```python
import warnings
warnings.simplefilter("always", UserWarning)
warnings.formatwarning = lambda message, category, *args, **kwargs: f"{category.__name__}: {message}\n"
import pandas as pd
pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 20)
from gchq_data_quality import DataQualityConfig, ValuesAreUnique, ValuesAreComplete
```

and creates a table `history` with `make_history()`. A later step shows it.

One report tells you the quality of the data at one time. The value of measurement comes from running the same rules again and again, and comparing the results. If an outage ends and the same rules give the same results as before, you have evidence that the data did not change.

To build a history, run the same rules on each batch of data, with the `measurement_time` of that batch, and join the report tables.

```python example
rules = [ValuesAreUnique(field="order_id"), ValuesAreComplete(field="email")]

batches = {
    "2025-03-03": pd.DataFrame({"order_id": [1, 2, 3, 4], "email": ["a@x.com", "b@x.com", None, "d@x.com"]}),
    "2025-03-04": pd.DataFrame({"order_id": [5, 6, 7, 8], "email": ["e@x.com", "f@x.com", "g@x.com", "h@x.com"]}),
    "2025-03-05": pd.DataFrame({"order_id": [9, 10, 9, 10], "email": ["i@x.com", None, "i@x.com", None]}),
}

tables = []
for day, batch in batches.items():
    config = DataQualityConfig(dataset_name="Orders", measurement_time=day, rules=rules)
    tables.append(config.execute(batch).to_dataframe(measurement_time_format="%Y-%m-%d"))

history_from_reports = pd.concat(tables, ignore_index=True)
print_table(history_from_reports[["measurement_time", "field", "data_quality_dimension", "records_evaluated", "records_passed", "pass_rate"]])
```

On 2025-03-05 both pass rates fall to 0.5. The batch has each order twice.

---

## Combining pass rates

The `email` validity rule gave these results:

| day | records_evaluated | records_passed | pass_rate |
|---|---|---|---|
| 1 | 2 | 1 | 0.5 |
| 2 | 98 | 98 | 1.0 |

What is the pass rate for the two days together?

```choice
- 0.75
  : This is the mean of the two pass rates. It gives day 1, with 2 records, the same weight as day 2, with 98 records.
+ 0.99
  : Together, 99 of 100 evaluated records passed. Add `records_passed` and `records_evaluated` separately, then divide.
- 1.0
  : One record on day 1 failed, so the combined pass rate is less than 1.
```

---

## Exercise: overall pass rate for each field

This is `history`:

```python example
print(history)
```

On 2025-03-05 the `email` rule evaluated 0 records, so its `records_passed` and `pass_rate` are missing.

Finish `overall_pass_rate(history)`. It returns a dictionary from each field to its overall pass rate: the sum of `records_passed` divided by the sum of `records_evaluated`.

```python exercise
def overall_pass_rate(history):
    return history.groupby("field")["pass_rate"].mean().to_dict()

print(overall_pass_rate(history))
```

```python tests
def test_email():
    "email is 99/100"
    got = overall_pass_rate(make_history())["email"]
    assert abs(got - 0.99) < 1e-9, f"email is {got}. Expected 0.99."

def test_name():
    "name is 245/300"
    got = overall_pass_rate(make_history())["name"]
    assert abs(got - 245 / 300) < 1e-9, f"name is {got}. Expected 245/300 = 0.8167."

def test_fields():
    "there is one entry for each field"
    got = sorted(overall_pass_rate(make_history()))
    assert got == ["email", "name", "phone"], f"The keys are {got}."
```

```hint
Group by `field`, then sum the two count columns. pandas `sum` skips missing values.
```

```hint
`totals = history.groupby("field")[["records_passed", "records_evaluated"]].sum()`, then divide one column by the other.
```

```python solution
def overall_pass_rate(history):
    totals = history.groupby("field")[["records_passed", "records_evaluated"]].sum()
    return (totals["records_passed"] / totals["records_evaluated"]).to_dict()

print(overall_pass_rate(history))
```

---

## Missing pass rates on a chart

On 2025-03-05 the `email` rule evaluated 0 records, and its pass rate is `None`. How should a line chart of the pass rate show that day?

```choice
- As 0, because no record passed
  : A pass rate of 0 means that every evaluated record failed. Here no record was evaluated. A 0 on the chart would look like a failure of the data.
- As 1, because no record failed
  : This hides the fact that there was nothing to measure.
+ As a gap in the line, with the record count shown under it
  : `None` means "no measurement". A gap shows that. The `records_evaluated` chart shows 0 for that day, which explains the gap.
```

---

## A dashboard layout

The package documentation recommends this layout for a dashboard:

```mermaid
flowchart TB
    a["Chart 1: pass_rate over measurement_time, one line for each data_quality_dimension"]
    b["Chart 2: records_evaluated over measurement_time, with the same time axis"]
    a --- b
```

Put the two charts one above the other, with the same time axis. A change in pass rate often has a matching change in the number of records. The next steps are patterns that the package authors describe in their documentation, and what each pattern meant in their data.

---

## Pattern: weekends

Validity is constant. Completeness falls on every Saturday and Sunday and returns to its normal level on Monday. The number of records evaluated does not change.

What is the most likely cause?

```choice
- The extraction pipeline fails at weekends
  : A pipeline fault would usually also change validity or the record count. Both are normal.
+ At the source, fewer fields are filled in at weekends
  : Only completeness changes, and only at weekends. Validity is normal, so the values that are present are extracted correctly. The cause is in how the source data is entered.
- The completeness rule has the wrong `na_values` at weekends
  : The rule is the same every day. A rule does not change with the day of the week.
```

---

## Pattern: Monday and Tuesday

Timeliness is lower on Mondays and Tuesdays. On those days, many more records are evaluated. At weekends, very few records are evaluated. The timeliness rule says that a record must be less than 24 hours old.

What is the most likely cause?

```choice
- The timeliness rule uses the wrong time zone
  : A time zone error would affect every day by the same amount.
+ Weekend data arrives on Monday and Tuesday
  : The weekend records are sent late, together with the records for Monday and Tuesday. That explains the higher record count. Many of the late records are more than 24 hours old, so they fail the timeliness rule.
- The data on Mondays has more duplicates
  : Duplicates affect uniqueness. The evidence is about timeliness and record counts.
```

---

## Pattern: a sudden fall in two dimensions

Completeness and validity both fall suddenly, on the same day. Fewer records are evaluated from that day.

What is the most likely cause?

```choice
+ A change in the data pipeline or in the format of the source data
  : Several dimensions changed at the same time, with fewer records. This suggests that values are no longer extracted as expected, for example after a change of format upstream or a change in your own pipeline.
- Users at the source became careless on that day
  : That would not usually change validity and record count at the same time as completeness.
- The rules are too strict
  : The rules did not change on that day. The data changed.
```

---

## Pattern: one dimension falls slowly

The accuracy pass rate of a `capital_city` field falls. No other result changes.

What are the two likely causes?

```choice
- A pipeline failure, or duplicate data
  : These would change other dimensions or the record count too.
+ The list of valid values is out of date, or a value with a spelling error has started to arrive
  : An accuracy rule compares values with a list. A new value fails if the list does not contain it. If a capital city changes its name, update the list. If the new value is a spelling error, fix the source.
- The timeliness rule is wrong
  : Timeliness did not change.
```

---

## Exercise: find sudden falls

Finish `flag_drops(history, threshold=0.1)`. For each field, it compares each pass rate with the previous pass rate **of the same field**. It returns a sorted list of `(field, measurement_time)` pairs where the pass rate fell by more than `threshold`.

Ignore rows with no pass rate: compare with the previous row of the same field that has one.

```python exercise
def flag_drops(history, threshold=0.1):
    data = history.sort_values("measurement_time")
    change = data["pass_rate"].diff()
    drops = data[change < -threshold]
    return sorted(zip(drops["field"], drops["measurement_time"]))

print(flag_drops(history))
```

```python tests
def test_history():
    "only name on 2025-03-04 is a fall"
    got = flag_drops(make_history())
    assert got == [("name", "2025-03-04")], f"Got {got}. Expected [('name', '2025-03-04')]. Compare each field only with itself."

def test_skip_missing():
    "a missing pass rate is skipped"
    h = pd.DataFrame({
        "measurement_time": ["d1", "d2", "d3"],
        "field": ["x", "x", "x"],
        "pass_rate": [0.9, None, 0.6],
    })
    got = flag_drops(h)
    assert got == [("x", "d3")], f"Got {got}. Expected [('x', 'd3')]: d3 is 0.3 below d1."

def test_threshold():
    "a fall equal to the threshold is not flagged"
    h = pd.DataFrame({"measurement_time": ["d1", "d2"], "field": ["x", "x"], "pass_rate": [0.75, 0.5]})
    got = flag_drops(h, threshold=0.25)
    assert got == [], f"Got {got}. Expected []: the fall is not more than the threshold."
```

```hint
The starter compares each row with the row above it, which can belong to a different field.
```

```hint
Drop rows with no `pass_rate` first. Then sort by field and time, and use `groupby("field")["pass_rate"].diff()`.
```

```python solution
def flag_drops(history, threshold=0.1):
    data = history.dropna(subset=["pass_rate"]).sort_values(["field", "measurement_time"])
    change = data.groupby("field")["pass_rate"].diff()
    drops = data[change < -threshold]
    return sorted(zip(drops["field"], drops["measurement_time"]))

print(flag_drops(history))
```

---

## Course recap

- A rule gives `records_passed / records_evaluated`. Read the pass rate together with `records_evaluated`.
- Only completeness counts nulls as failures. Use `na_values` for values that mean "missing".
- Lists, ranges and patterns compare exactly. End patterns with `$`. Read code columns as text.
- Expressions need backticks and one `True` or `False` for each row. `skip_if_null` and `filter` decide which rows are evaluated.
- Timeliness converts everything to UTC. A date with no time is midnight. Use `dayfirst=True` for UK dates, and ISO 8601 durations such as `"PT6H"`.
- `DataQualityConfig` runs many rules. Write the rules in YAML, quote values that must be text, and check the loaded rules for ignored keys.
- Keep patterns in one file. Use single quotes or `|-`. Check that every name exists and every pattern compiles.
- Combine pass rates by adding the counts. Compare each rule with its own history, and read several dimensions together.

The last lesson is a capstone challenge that uses ideas from the whole course.
