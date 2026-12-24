# Glossary

## accuracy
The data quality dimension that asks whether a value is correct. This package measures it by checking whether the value is in an authoritative list.

## authoritative list
Also: list of allowed values
A list of permitted values from a source that your organisation accepts as correct, for example an official list of country codes.

## block form
Also: `|-`
A YAML form for text over one or more lines. The text is indented below a `|` or `|-` character and needs no quotes.

## completeness
The data quality dimension that asks whether a value is present.

## consistency
The data quality dimension that asks whether values agree with each other, for example the start and end dates in one row.

## data quality dimension
Also: dimension
A name for one type of data quality question. The six DAMA dimensions are uniqueness, completeness, accuracy, validity, consistency and timeliness. DAMA is an international association for data management.

## `DataQualityConfig`
Also: config
An object that holds a list of rules and information about the measurement, such as the dataset name. It runs all the rules on one table.

## `DataQualityReport`
The object that a config returns when it runs. It holds one result for each rule.

## DataFrame
Also: `DataFrame`
The pandas object for a table. It has named columns, and an index with a label for each row.

## expression
A line of text that pandas calculates for the columns of a table, for example `` `end` >= `start` ``. In this package, column names in an expression are in backticks.

## field
Only: `field`, each field, same field, different field
The name of the column that a rule checks.

## filter
Also: `filter`
An expression that selects the rows that a rule checks. The rule ignores the other rows.

## inclusive
A limit is inclusive if a value equal to the limit is accepted.

## index label
The label that pandas gives to a row. By default the labels are 0, 1, 2 and so on.

## ISO 8601
Also: ISO 8601 duration
An international standard for writing dates, times and durations as text. For example, `2023-01-05` is 5 January 2023, and `PT6H` is 6 hours.

## `na_values`
A rule parameter. It lists the values that the rule must treat as missing, such as `"N/A"` or `-1`.

## null
Also: null value, NULL
A missing value. pandas uses `None`, `NaN` and `NaT` for it. `NaT` is the missing value for dates.

## pass rate
Also: `pass_rate`
The number of records that pass a rule, divided by the number of records that the rule evaluated.

## patterns file
A YAML file that gives a name to each regular expression, so that several rules can use the same expression by its name.

## pydantic
A Python package that checks the types and names of input values. gchq-data-quality uses it to read rules.

## raw string
A Python string with `r` before the quotes. Python does not change the backslashes in it.

## record
Only: records, one record, each record, no record, failed record, evaluated record, record count
One row of a table.

## `records_evaluated`
Also: records evaluated
The number of records that a rule checked. It does not include the records that the rule skipped.

## reference date
Also: `reference_date`
The date that a relative time window is calculated from.

## regular expression
Also: regex
A pattern that describes text, for example `^\d{4}$` for exactly four digits. The word is often shortened to regex.

## `skip_if_null`
A rule parameter. It decides which rows the rule skips because they contain null values.

## snake case
A way to write names in lower case with underscores between the words, for example `values_match_regex`.

## time delta
Also: timedelta, `timedelta`
A length of time, such as 6 hours or 2 days. It can be negative.

## timeliness
The data quality dimension that asks whether a date is inside the expected time window.

## uniqueness
The data quality dimension that asks whether a value occurs only once.

## UTC
Coordinated Universal Time. The standard time that other time zones are measured from. For example, New York is 5 hours behind UTC in winter.

## validity
The data quality dimension that asks whether a value has the right format or is in the right range.

## YAML
A text format for configuration files. It uses names, colons, indentation and lists.
