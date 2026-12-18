---
title: Capstone: repair a project
description: Repair a small project so that it runs from any folder and its tests pass, using ideas from all four lessons, and check it against 13 tests.
packages: pytest
files: lab.py
---

```python setup
exec(open("lab.py").read())

def run_all(files):
    make_project(files)
    show_tree()
    print()
    python_m("weather", pythonpath=["src"])
    python("scripts/nightly.py", pythonpath=["src"])
    pytest()
```

## The task

A colleague wrote a small package, `weather`. It reads temperatures from a CSV file inside the package and prints their mean. The package works on the colleague's computer, but only when they type the commands in some folders. Your task is to repair the project so that every command below works, from every folder that is listed.

This is the project:

```
myproject/
    pyproject.toml
    src/
        weather/
            __init__.py
            config.py           # settings
            loader.py           # reads data/readings.csv
            stats.py            # mean()
            report.py           # build_report()
            data/
                readings.csv
    scripts/
        csv.py                  # a helper for CSV files
        nightly.py              # a script that a scheduled job runs
    tests/
        conftest.py             # a fixture: temps
        unit/
            test_stats.py
            test_report.py
        integration/
            test_report.py
```

This diagram shows which module imports which:

```mermaid
flowchart LR
    main["python -m weather"] --> report[weather.report]
    nightly[scripts/nightly.py] --> report
    report --> stats[weather.stats]
    report --> loader[weather.loader]
    stats -. "DECIMALS" .-> report
    loader --> config[weather.config]
    loader --> csv[csv]
```

The task uses ideas from all four lessons: `sys.path`, name clashes, `__name__` and circular imports (lesson 1), the working folder and `__file__` (lesson 2), packages, relative imports and `__main__.py` (lesson 3), and pytest, `conftest.py` and `pyproject.toml` (lesson 4).

`weather.stats` imports `DECIMALS` from `weather.report`, and `weather.report` imports `mean` from `weather.stats`. What happens when a program imports `weather.stats` first?

```choice
- It works, because Python imports each module only once
  : Python imports each module once, and that is the cause of the problem. When `report` asks for `mean`, `stats` is in `sys.modules` but has not yet run the line that defines `mean`.
+ It fails with an `ImportError` about a partially initialized module
  : `stats` starts, imports `report`, and `report` asks for `mean` from `stats`, which is not defined yet. The fix from lesson 1 is to move the shared name to a third module, for example `config.py`.
- It fails only if `report` is imported first
  : The import fails in both orders. Each module asks for a name that the other module defines after its import line.
```

---

## How the checks work

Every code cell in this lesson runs this setup first:

```python
exec(open("lab.py").read())

def run_all(files):
    make_project(files)
    show_tree()
    print()
    python_m("weather", pythonpath=["src"])
    python("scripts/nightly.py", pythonpath=["src"])
    pytest()
```

The first line loads the helpers from lesson 1: `make_project`, `show_tree`, `python`, `python_m` and `pytest`. `run_all(files)` creates the project, shows its files, and runs three commands in `myproject`. Press **Run** to see the output of the commands.

The exercise code is one dictionary, `files`, from file path to file text. To change a file, change its text. To rename a file, change its key. To add a file, add a key.

The capstone is one exercise. When you press **Check**, the page runs all 13 checks and lists each one with ✓ or ✗. Each failed check shows the command and the output or the error. **Show the checks** shows the test code.

`pythonpath=["src"]` in the helpers imitates `PYTHONPATH=src` in the terminal. The scheduled job runs `python scripts/nightly.py` with `PYTHONPATH=src`. `weather/loader.py` contains `import csv`. What happens in the scheduled job?

```choice
+ `import csv` imports `scripts/csv.py`, and the loader fails
  : `python scripts/nightly.py` puts `scripts` in `sys.path[0]`. Python finds `scripts/csv.py` before the standard library's `csv`. Rename the helper, for example to `csv_tools.py`.
- `import csv` imports the standard library's `csv`, because `src` comes first
  : `sys.path[0]` is the script's folder, `scripts`. The folders from `PYTHONPATH` come after it.
- It works, because `loader.py` is in a package
  : `import csv` is an absolute import. Python searches every folder in `sys.path`, in order, whatever package the importing module is in.
```

---

## The requirements

The checks test these things. "From `myproject`" means the command is typed in the folder `myproject`.

1. No file in the project has the name of a standard-library module.
2. No file changes `sys.path`.
3. `import weather.stats` works, and `import weather.report` works, each in a new process.
4. `import weather.report` prints nothing.
5. `python -m weather` prints `Mean temperature: 12.5`, from `myproject` with `PYTHONPATH=src`.
6. `python -m weather` prints the same, from the folder above `myproject` with `PYTHONPATH=myproject/src`.
7. `python scripts/nightly.py` prints `nightly: Mean temperature: 12.5`, from `myproject` with `PYTHONPATH=src`.
8. `pytest` passes all 3 tests, from `myproject`, with no `PYTHONPATH`. `python -m pytest` passes too.
9. `pytest` passes when typed in `myproject/tests`.
10. `pyproject.toml` uses the `importlib` import mode.
11. No test file imports from `conftest`.

```python exercise
files = {
    "pyproject.toml": """
        [project]
        name = "weather"
        version = "0.1"

        [tool.pytest.ini_options]
        testpaths = ["tests"]
    """,
    "src/weather/__init__.py": "",
    "src/weather/config.py": """
        DATA_FILE = "data/readings.csv"
    """,
    "src/weather/data/readings.csv": "day,temp\nmon,10\ntue,12\nwed,15.5\nthu,12.5\n",
    "src/weather/loader.py": """
        import csv
        import config

        def load_temps(path=None):
            with open(path or config.DATA_FILE, newline="") as f:
                return [float(row["temp"]) for row in csv.DictReader(f)]
    """,
    "src/weather/stats.py": """
        from weather.report import DECIMALS

        def mean(values):
            return round(sum(values) / len(values), DECIMALS)
    """,
    "src/weather/report.py": """
        from weather.stats import mean
        from weather.loader import load_temps

        DECIMALS = 1

        def build_report(temps):
            return f"Mean temperature: {mean(temps)}"

        print(build_report(load_temps()))
    """,
    "scripts/csv.py": """
        def header(path):
            with open(path) as f:
                return f.readline().strip().split(",")
    """,
    "scripts/nightly.py": """
        from weather.report import build_report
        from weather.loader import load_temps

        print("nightly:", build_report(load_temps()))
    """,
    "tests/conftest.py": """
        import sys
        sys.path.insert(0, "src")

        import pytest

        @pytest.fixture
        def temps():
            return [10.0, 20.0]
    """,
    "tests/unit/test_stats.py": """
        from conftest import temps
        from weather.stats import mean

        def test_mean(temps):
            assert mean(temps) == 15.0
    """,
    "tests/unit/test_report.py": """
        from weather.report import build_report

        def test_build_report(temps):
            assert build_report(temps) == "Mean temperature: 15.0"
    """,
    "tests/integration/test_report.py": """
        from weather.loader import load_temps

        def test_real_file():
            assert load_temps() == [10.0, 12.0, 15.5, 12.5]
    """,
}

run_all(files)
```

```python tests report
import sys as _sys
from contextlib import redirect_stdout as _redirect
from io import StringIO as _StringIO

def _make():
    make_project(dict(files))

def _quiet(fn, *args, **kwargs):
    # The helpers print the command and its output. Keep that text for the messages instead.
    buf = _StringIO()
    with _redirect(buf):
        result = fn(*args, **kwargs)
    return result, buf.getvalue().strip()

def _expect_output(fn, args, kwargs, expected):
    _make()
    r, shown = _quiet(fn, *args, **kwargs)
    assert r.ok and expected in r.output, f"Expected the output to contain {expected!r}. The terminal shows:\n{shown}"

def test_no_stdlib_names():
    "1. no file has the name of a standard-library module"
    clashes = []
    for path in files:
        name = path.split("/")[-1]
        if name.endswith(".py") and name[:-3] in _sys.stdlib_module_names:
            clashes.append(path)
    assert not clashes, f"These files have the names of standard-library modules: {clashes}. Rename them, and change the imports that use them."

def test_no_sys_path():
    "2. no file changes sys.path"
    found = [path for path, text in files.items() if "sys.path" in text]
    assert not found, f"These files change sys.path: {found}. Configure the project instead."

def test_import_stats_first():
    "3a. import weather.stats works in a new process"
    _make()
    files_check = dict(files)
    files_check["check_stats.py"] = "import weather.stats\n"
    make_project(files_check)
    r, shown = _quiet(python, "check_stats.py", pythonpath=["src"])
    assert r.ok, (
        "A script that contains only `import weather.stats` failed:\n" + shown +
        "\nTwo modules that import names from each other fail. Move DECIMALS to config.py and import it from there in stats.py."
    )

def test_import_report_first():
    "3b. import weather.report works in a new process"
    files_check = dict(files)
    files_check["check_report.py"] = "import weather.report\n"
    make_project(files_check)
    r, shown = _quiet(python, "check_report.py", pythonpath=["src"])
    assert r.ok, "A script that contains only `import weather.report` failed:\n" + shown

def test_import_prints_nothing():
    "4. import weather.report prints nothing"
    files_check = dict(files)
    files_check["check_report.py"] = "import weather.report\n"
    make_project(files_check)
    r, shown = _quiet(python, "check_report.py", pythonpath=["src"])
    assert r.ok, "Not checked: `import weather.report` failed. See check 3b."
    assert r.output.strip() == "", (
        f"Importing weather.report printed:\n{r.output.strip()}\n"
        "Importing a module runs its top-level code. Move the print into a function that only `python -m weather` calls."
    )

def test_dash_m_root():
    "5. python -m weather works from myproject"
    _make()
    r, shown = _quiet(python_m, "weather", pythonpath=["src"])
    hint = ""
    if "cannot be directly executed" in shown:
        hint = "\n`python -m package` runs package/__main__.py. Add src/weather/__main__.py."
    elif "No module named 'config'" in shown:
        hint = "\n`import config` inside a package is a Python 2 implicit relative import. Write `from weather import config` or `from . import config`."
    assert r.ok and "Mean temperature: 12.5" in r.output, "Expected 'Mean temperature: 12.5'. The terminal shows:\n" + shown + hint

def test_dash_m_other_folder():
    "6. python -m weather works from the folder above myproject"
    _make()
    r, shown = _quiet(python_m, "weather", cwd="..", pythonpath=["myproject/src"])
    hint = ""
    if "FileNotFoundError" in shown:
        hint = ("\nA relative file path is resolved from the working folder. "
                "Build the path from Path(__file__).parent in config.py.")
    assert r.ok and "Mean temperature: 12.5" in r.output, "Expected 'Mean temperature: 12.5'. The terminal shows:\n" + shown + hint

def test_nightly():
    "7. python scripts/nightly.py works from myproject"
    _make()
    r, shown = _quiet(python, "scripts/nightly.py", pythonpath=["src"])
    assert r.ok and "nightly: Mean temperature: 12.5" in r.output, (
        "Expected 'nightly: Mean temperature: 12.5'. The terminal shows:\n" + shown
    )

def _pytest_summary(shown):
    # Keep the command, the error lines and the summary lines of pytest's output.
    lines = shown.splitlines()
    keep = [lines[0]] + [l for l in lines[1:] if l.startswith(("E ", "ERROR", "FAILED", "import file mismatch"))
                         or " passed" in l or " failed" in l or " error" in l]
    return "\n".join(keep)

def test_pytest_root():
    "8a. pytest passes all 3 tests from myproject"
    _make()
    r, shown = _quiet(pytest)
    assert r.ok and "3 passed" in r.output, "Expected '3 passed'. The terminal shows (shortened):\n" + _pytest_summary(shown)

def test_python_m_pytest_root():
    "8b. python -m pytest passes all 3 tests from myproject"
    _make()
    r, shown = _quiet(pytest, module=True)
    assert r.ok and "3 passed" in r.output, "Expected '3 passed'. The terminal shows (shortened):\n" + _pytest_summary(shown)

def test_pytest_tests_folder():
    "9. pytest passes when typed in myproject/tests"
    _make()
    r, shown = _quiet(pytest, cwd="tests")
    assert r.ok and "3 passed" in r.output, "Expected '3 passed'. The terminal shows (shortened):\n" + _pytest_summary(shown)

def test_importlib_mode():
    "10. pyproject.toml uses the importlib import mode"
    text = files.get("pyproject.toml", "")
    assert "--import-mode=importlib" in text, (
        "Add addopts = \"--import-mode=importlib\" under [tool.pytest.ini_options]. "
        "It also allows two test files with the same name, such as the two test_report.py files."
    )

def test_no_conftest_import():
    "11. no test file imports from conftest"
    found = [path for path, text in files.items()
             if path.startswith("tests/") and not path.endswith("conftest.py")
             and ("from conftest" in text or "import conftest" in text)]
    assert not found, (
        f"These files import from conftest: {found}. pytest gives a fixture to a test that has an argument with the "
        "fixture's name. The test does not need to import it."
    )
```

```hint
Start with the first failed check. The message shows what the terminal printed, and most messages say what to change. Checks 1 and 2 need only a rename and a deletion.
```

```hint
Circular import: put `DECIMALS = 1` in `config.py`, and write `from weather.config import DECIMALS` in `stats.py`. In `loader.py`, write `from weather import config`. In `report.py`, put the `print` line in a function `main()`.
```

```hint
Add `"src/weather/__main__.py"` with `from weather.report import main` and `main()`. In `config.py`, write `DATA_FILE = Path(__file__).parent / "data" / "readings.csv"`, with `from pathlib import Path`.
```

```hint
In `pyproject.toml`, add `pythonpath = ["src"]` and `addopts = "--import-mode=importlib"` under `[tool.pytest.ini_options]`. Delete the `sys.path` lines from `conftest.py` and the `from conftest import temps` line from `test_stats.py`.
```

```python solution
files = {
    "pyproject.toml": """
        [project]
        name = "weather"
        version = "0.1"

        [tool.pytest.ini_options]
        testpaths = ["tests"]
        pythonpath = ["src"]
        addopts = "--import-mode=importlib"
    """,
    "src/weather/__init__.py": "",
    "src/weather/__main__.py": """
        from weather.report import main

        main()
    """,
    "src/weather/config.py": """
        from pathlib import Path

        DATA_FILE = Path(__file__).parent / "data" / "readings.csv"
        DECIMALS = 1
    """,
    "src/weather/data/readings.csv": "day,temp\nmon,10\ntue,12\nwed,15.5\nthu,12.5\n",
    "src/weather/loader.py": """
        import csv
        from weather import config

        def load_temps(path=None):
            with open(path or config.DATA_FILE, newline="") as f:
                return [float(row["temp"]) for row in csv.DictReader(f)]
    """,
    "src/weather/stats.py": """
        from weather.config import DECIMALS

        def mean(values):
            return round(sum(values) / len(values), DECIMALS)
    """,
    "src/weather/report.py": """
        from weather.stats import mean
        from weather.loader import load_temps

        def build_report(temps):
            return f"Mean temperature: {mean(temps)}"

        def main():
            print(build_report(load_temps()))

        if __name__ == "__main__":
            main()
    """,
    "scripts/csv_tools.py": """
        def header(path):
            with open(path) as f:
                return f.readline().strip().split(",")
    """,
    "scripts/nightly.py": """
        from weather.report import build_report
        from weather.loader import load_temps

        print("nightly:", build_report(load_temps()))
    """,
    "tests/conftest.py": """
        import pytest

        @pytest.fixture
        def temps():
            return [10.0, 20.0]
    """,
    "tests/unit/test_stats.py": """
        from weather.stats import mean

        def test_mean(temps):
            assert mean(temps) == 15.0
    """,
    "tests/unit/test_report.py": """
        from weather.report import build_report

        def test_build_report(temps):
            assert build_report(temps) == "Mean temperature: 15.0"
    """,
    "tests/integration/test_report.py": """
        from weather.loader import load_temps

        def test_real_file():
            assert load_temps() == [10.0, 12.0, 15.5, 12.5]
    """,
}

run_all(files)
```

---

## Which lesson each check came from

| Check | Idea | Lesson |
|---|---|---|
| 1, 7 | `sys.path[0]` is the script's folder, and a file with a module's name hides that module | 1 |
| 3a, 3b | circular imports, and moving shared names to a third module | 1 |
| 4 | importing a module runs its top-level code, `__name__` | 1 |
| 6 | relative file paths use the working folder, `Path(__file__).parent` | 2 |
| 5 | `__main__.py`, `python -m package`, imports inside a package | 3 |
| 2, 8, 9, 10 | `pythonpath` and `--import-mode=importlib` in `pyproject.toml`, no `sys.path` changes | 4 |
| 11 | pytest gives fixtures from `conftest.py` to tests by argument name | 4 |

After your repair, a new colleague clones the project. They type `python src/weather/report.py` in `myproject` and get `ModuleNotFoundError: No module named 'weather'`. What do you tell them?

```choice
- Add `sys.path.insert(0, "src")` to the top of `report.py`
  : This works only when the working folder is `myproject`, and it hides the real problem. Check 2 does not allow it.
- Change the imports in `report.py` to relative imports such as `from .stats import mean`
  : `python src/weather/report.py` runs the file as a script with no package, so relative imports fail with "no known parent package".
+ Run `python -m weather` with `PYTHONPATH=src`, or install the project with `pip install -e .`
  : `python path/to/file.py` puts only the file's folder, `src/weather`, in `sys.path[0]`, so `weather` is not found. `python -m weather` runs the package's `__main__.py`, and an editable install puts `src` in `sys.path` for every command.
```

---

## Recap

You repaired a project so that it works from any folder, and its tests pass with both `pytest` and `python -m pytest`. The ideas from the course that the checks tested:

- `sys.path[0]` depends on the command. A file in that folder with a module's name hides the module.
- Two modules that import names from each other fail. Move the shared names to a third module.
- Importing a module runs its top-level code. Put program code in a function, and call it from `__main__.py` or under `if __name__ == "__main__":`.
- Relative file paths use the working folder. Build paths to the program's own files from `Path(__file__).parent`.
- Inside a package, use absolute imports such as `from weather import config`, or explicit relative imports.
- Configure pytest in `pyproject.toml` with `pythonpath` and `--import-mode=importlib`. Do not change `sys.path`. Tests receive fixtures by argument name.

This is the end of the Python imports course.
