"""Print tables in a form that the lesson page shows as an HTML table.

    from tables import print_table
    print_table([[1, "Ada"], [2, "Bob"]], columns=["id", "name"])
    print_table(dataframe)          # a pandas DataFrame also works

print_table prints a Markdown table. The lesson page finds Markdown tables in the
printed output and shows each one as an HTML table, so the columns line up at any
screen width. In a terminal the Markdown text is still readable.
"""

__all__ = ["print_table", "markdown_table"]


def _cell(value, none="None"):
    if value is None:
        text = none
    elif isinstance(value, float) and value != value:
        text = "NaN"  # the same text that pandas prints
    else:
        text = str(value)
    return text.replace("\\", "\\\\").replace("|", "\\|").replace("\n", " ")


def _rows_and_columns(rows, columns):
    # A pandas DataFrame: use its column names and values. The index is left out.
    if hasattr(rows, "columns") and hasattr(rows, "itertuples"):
        return [list(r) for r in rows.itertuples(index=False)], [str(c) for c in rows.columns]
    rows = [list(r.values()) if isinstance(r, dict) else list(r) for r in rows]
    if columns is None:
        first = rows[0] if rows else []
        columns = [str(i + 1) for i in range(len(first))]
    return rows, [str(c) for c in columns]


def markdown_table(rows, columns=None, none="None"):
    """Return rows (a list of lists or dicts, or a DataFrame) as the text of a Markdown table."""
    if columns is None and isinstance(rows, list) and rows and isinstance(rows[0], dict):
        columns = list(rows[0].keys())
    rows, columns = _rows_and_columns(rows, columns)
    lines = ["| " + " | ".join(_cell(c) for c in columns) + " |",
             "|" + "|".join("---" for _ in columns) + "|"]
    for row in rows:
        lines.append("| " + " | ".join(_cell(v, none) for v in row) + " |")
    return "\n".join(lines)


def print_table(rows, columns=None, none="None"):
    """Print a table. none is the text shown for None values (for example "NULL")."""
    print(markdown_table(rows, columns, none))
