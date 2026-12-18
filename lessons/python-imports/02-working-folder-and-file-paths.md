---
title: Where "here" is: the working folder and __file__
description: Relative file paths, the working folder, __file__ and pathlib, who sets the working folder, os.chdir, notebooks and data files in packages.
files: lab.py
---

```python setup
exec(open("lab.py").read())
```

## Predict

This lesson uses the helpers from lesson 1: `make_project`, `show_tree`, `python` and `python_m`.

`report.py` reads a data file with a relative path.

```python
# myproject/report.py
text = open("data/prices.csv").read()
print(len(text.splitlines()), "lines")
```

The file `data/prices.csv` is in `myproject`. You type this in the folder `/tmp`:

```
python myproject/report.py
```

What happens?

```choice
- It prints the number of lines
  : In lesson 1, `import` found files next to the script from any folder. `open` does not use the same rule.
+ `FileNotFoundError`
  : `open("data/prices.csv")` looks for `/tmp/data/prices.csv`, because a relative file path is relative to the working folder. The working folder is `/tmp`.
- `ModuleNotFoundError`
  : `open` does not import anything. A missing file raises `FileNotFoundError`.
```

---

## Run it

```python example
make_project({
    "data/prices.csv": "apple,0.5\npear,0.75\n",
    "report.py": """
        text = open("data/prices.csv").read()
        print(len(text.splitlines()), "lines")
    """,
})
python("report.py")
python("myproject/report.py", cwd="..")
```

Python resolves a relative file path, such as `"data/prices.csv"`, from the working folder of the process. It does not matter which file contains the `open` call.

| What | Searched from |
|---|---|
| `import helpers` | The folders in `sys.path` |
| `open("data/prices.csv")`, `Path("data")`, `pd.read_csv("data/x.csv")` | The working folder |

The two rules are separate. A script can import its modules and still fail to find its data files.

---

## Two different "here"s

There are two places that a program can mean by "here":

- **The working folder.** Each process has one. `Path.cwd()` and `os.getcwd()` return it. Relative file paths use it.
- **The folder of the source file.** Each module has the variable `__file__`, which is the path of its `.py` file. `Path(__file__).parent` is the folder that contains the file.

The `/` operator joins a `Path` and a name: `Path(__file__).parent / "data"` is the folder `data` next to the source file.

This script prints both. It runs from three working folders:

```python example
make_project({
    "app/where.py": """
        from pathlib import Path
        print("working folder:", Path.cwd())
        print("this file:     ", Path(__file__))
        print("its folder:    ", Path(__file__).parent)
    """,
})
python("app/where.py")
python("where.py", cwd="app")
python("myproject/app/where.py", cwd="..")
```

The working folder changes with the command. `__file__` stays the same.

---

## Who sets the working folder

The program does not choose its working folder. The program or tool that starts it does.

| Started by | Working folder |
|---|---|
| A terminal | The folder that the terminal is in when you type the command |
| VS Code "Run Python File" | The workspace folder (the folder you opened), by default |
| PyCharm run configuration | The "Working directory" field, which is the script's folder by default |
| Jupyter notebook | The notebook's folder, by default |
| `cron` | The user's home folder |
| A Docker container | The `WORKDIR` from the Dockerfile |

The same script can therefore find a file when you run it one way, and not find it when you run it another way.

---

## A scheduled job

A script runs every night from `cron`. The line in the crontab is:

```
0 2 * * * python /home/ada/project/report.py
```

`report.py` opens `"data/prices.csv"`. The file is in `/home/ada/project/data`. What happens at 2 a.m.?

```choice
- It works, because the crontab line gives the full path of the script
  : The full path tells Python which script to run. It does not change the working folder.
+ `FileNotFoundError`, because the working folder is `/home/ada`
  : `cron` starts the job in the home folder. Python looks for `/home/ada/data/prices.csv`.
- It works, because Python changes the working folder to the script's folder
  : Python never changes the working folder by itself.
```

---

## Fix the data path

Change `report.py` so that it finds `prices.csv` from any working folder. Build the path from `__file__`.

```python exercise
files = {
    "data/prices.csv": "apple,0.5\npear,0.75\n",
    "report.py": """
        from pathlib import Path

        DATA_FILE = Path("data/prices.csv")

        text = DATA_FILE.read_text()
        print(len(text.splitlines()), "lines")
    """,
}
make_project(files)
python("report.py")
python("myproject/report.py", cwd="..")
```

```python tests
def test_from_project_root():
    "runs when typed in myproject"
    make_project(files)
    r = python("report.py")
    assert r.ok, f"Typed in myproject, the script ended with: {r.error}"

def test_from_tmp():
    "runs when typed in /tmp"
    make_project(files)
    r = python("myproject/report.py", cwd="..")
    assert r.ok, f"Typed in /tmp, the script ended with: {r.error}"
    assert "2 lines" in r.output, f"The output is {r.output!r}. Expected '2 lines'."

def test_from_data_folder():
    "runs when typed in myproject/data"
    make_project(files)
    r = python("../report.py", cwd="data")
    assert r.ok, f"Typed in myproject/data, the script ended with: {r.error}"

def test_no_chdir():
    "the script does not change the working folder"
    assert "chdir" not in files["report.py"], "Do not call os.chdir. Build the path from __file__ instead."
```

```hint
`Path("data/prices.csv")` is relative, so Python resolves it from the working folder.
```

```hint
`Path(__file__).parent` is the folder that contains `report.py`. The `/` operator joins paths.
```

```hint
`DATA_FILE = Path(__file__).parent / "data" / "prices.csv"`
```

```python solution
files = {
    "data/prices.csv": "apple,0.5\npear,0.75\n",
    "report.py": """
        from pathlib import Path

        DATA_FILE = Path(__file__).parent / "data" / "prices.csv"

        text = DATA_FILE.read_text()
        print(len(text.splitlines()), "lines")
    """,
}
make_project(files)
python("report.py")
python("myproject/report.py", cwd="..")
```

---

## Moving up from `__file__`

In a larger project the code is in a subfolder, and the data is in the project root:

```
myproject/
    data/
        prices.csv
    tools/
        reports/
            config.py
```

`Path.parents` is the sequence of folders above a path. `parents[0]` is the same as `.parent`, `parents[1]` is the folder above that, and so on.

In `config.py`, `Path(__file__)` is `/tmp/myproject/tools/reports/config.py`. Which expression gives `/tmp/myproject`?

```choice
- `Path(__file__).parents[1]`
  : `parents[0]` is `reports`, `parents[1]` is `tools`. You need one more level.
+ `Path(__file__).parents[2]`
  : `parents[0]` is the file's folder (`reports`). `parents[1]` is `tools`. `parents[2]` is `myproject`.
- `Path(__file__).parent.parent`
  : `.parent.parent` is the same as `parents[1]`, which is `tools`.
- `Path("../..")`
  : This is relative, so Python resolves it from the working folder, not from `config.py`.
```

Check it:

```python example
from pathlib import Path
p = Path("/tmp/myproject/tools/reports/config.py")
for i in range(4):
    print(f"parents[{i}] =", p.parents[i])
```

---

## Project paths in one place

Finish `config.py`. It must set:

- `PROJECT_ROOT`: the `myproject` folder
- `DATA_DIR`: the `data` folder in the project root

Both must be absolute paths that do not depend on the working folder. `show.py` is in the same folder as `config.py`, so `import config` finds it (lesson 1).

```python exercise
config_source = """
    from pathlib import Path

    PROJECT_ROOT = Path(__file__).parent
    DATA_DIR = Path("data")
"""

files = {
    "data/prices.csv": "apple,0.5\n",
    "tools/reports/config.py": config_source,
    "tools/reports/show.py": """
        from config import PROJECT_ROOT, DATA_DIR
        print("PROJECT_ROOT =", PROJECT_ROOT)
        print("DATA_DIR =", DATA_DIR)
        print("prices found:", (DATA_DIR / "prices.csv").exists())
    """,
}
make_project(files)
python("tools/reports/show.py")
```

```python tests
def _run_from(cwd, script):
    files["tools/reports/config.py"] = config_source
    make_project(files)
    return python(script, cwd=cwd)

def test_runs():
    "show.py runs"
    r = _run_from(".", "tools/reports/show.py")
    assert r.ok, f"The run ended with: {r.error}"

def test_root():
    "PROJECT_ROOT is /tmp/myproject"
    r = _run_from(".", "tools/reports/show.py")
    assert "PROJECT_ROOT = /tmp/myproject\n" in r.output, f"The output is:\n{r.output}\nExpected PROJECT_ROOT = /tmp/myproject"

def test_data_dir():
    "DATA_DIR is /tmp/myproject/data"
    r = _run_from(".", "tools/reports/show.py")
    assert "DATA_DIR = /tmp/myproject/data\n" in r.output, f"The output is:\n{r.output}\nExpected DATA_DIR = /tmp/myproject/data (an absolute path)."

def test_other_folder():
    "the data folder is found when the command is typed in /tmp"
    r = _run_from("..", "myproject/tools/reports/show.py")
    assert r.ok and "prices found: True" in r.output, "Typed in /tmp, the run failed or did not find prices.csv:\n" + r.output
```

```hint
`Path(__file__)` is `/tmp/myproject/tools/reports/config.py`. Count the folders up to `myproject`.
```

```hint
`PROJECT_ROOT = Path(__file__).parents[2]`. Build `DATA_DIR` from `PROJECT_ROOT`.
```

```python solution
config_source = """
    from pathlib import Path

    PROJECT_ROOT = Path(__file__).parents[2]
    DATA_DIR = PROJECT_ROOT / "data"
"""

files = {
    "data/prices.csv": "apple,0.5\n",
    "tools/reports/config.py": config_source,
    "tools/reports/show.py": """
        from config import PROJECT_ROOT, DATA_DIR
        print("PROJECT_ROOT =", PROJECT_ROOT)
        print("DATA_DIR =", DATA_DIR)
        print("prices found:", (DATA_DIR / "prices.csv").exists())
    """,
}
make_project(files)
python("tools/reports/show.py")
```

`parents[2]` depends on where `config.py` is. If you move the file, you must change the number. Keep this calculation in one module, and import `PROJECT_ROOT` from there.

---

## Paths that the user types

Not every relative path is a mistake. A command-line tool `convert.py` takes an output file name from the user:

```
myproject/data$ python ../convert.py result.csv
```

Where should `convert.py` write `result.csv`?

```choice
+ In the working folder, `myproject/data`
  : The user typed `result.csv` while in `myproject/data`, so they mean `myproject/data/result.csv`. Every command-line tool, such as `cp` or `git`, resolves the user's paths from the working folder. Use `Path(arg)` as it is.
- In the script's folder, `myproject`
  : This surprises the user. They typed a path relative to their own folder. Only files that belong to the program, such as its templates, belong next to `__file__`.
- In the user's home folder
  : No rule puts relative paths in the home folder. A relative path means relative to the working folder.
```

The rule:

- A path that the **user** gives: resolve it from the working folder.
- A path to a file that is part of the **program**: build it from `__file__`.

---

## `os.chdir` changes it for everything

`os.chdir(path)` changes the working folder of the whole process. Every relative path that the program uses after the call is resolved from the new folder.

In this example, `save_report` changes the folder to `out` to write a file. (The empty file `out/.keep` only makes the folder `out` exist.)

```python example
make_project({
    "data/prices.csv": "apple,0.5\n",
    "out/.keep": "",
    "main.py": """
        import os
        from pathlib import Path

        def save_report():
            os.chdir("out")              # change folder to write the report
            Path("report.txt").write_text("done")

        print("before:", Path("data/prices.csv").exists())
        save_report()
        print("after: ", Path("data/prices.csv").exists())
    """,
})
python("main.py")
```

`save_report` changed the working folder and did not change it back. After the call, `data/prices.csv` means `out/data/prices.csv`. Avoid `os.chdir` in library code. Pass full paths to `open` instead, for example `Path("out") / "report.txt"`.

---

## Notebooks

A notebook `analysis.ipynb` is in `myproject/notebooks`. A cell contains:

```python
from pathlib import Path
DATA = Path(__file__).parent.parent / "data"
```

What happens when you run the cell?

```choice
- `DATA` is `myproject/data`
  : This is the result in a `.py` file in `notebooks`. A notebook is not a `.py` file.
+ `NameError: name '__file__' is not defined`
  : Notebook cells run in the module `__main__` of the kernel, which has no source file, so Jupyter does not set `__file__`. The interactive Python prompt also has no `__file__`.
- `DATA` is the `data` folder next to the kernel program
  : `__file__` is not set to anything in a notebook, so the cell raises an error.
```

In a notebook, the working folder is the notebook's folder by default. Two options that work:

- Use a path relative to the notebook's folder, for example `Path("../data")`. This works when the notebook runs in the default folder.
- Put the paths in a module of your package, as in the `config.py` exercise, and import them. This works from notebooks, scripts and tests.

---

## Data files inside a package

A package (a folder of modules with an `__init__.py`, see lesson 3) can contain data files, such as a default config. When the package is installed, the data file is wherever the package is. Python's `importlib.resources` module finds files by package name, not by working folder.

The example runs the same module twice: typed in `myproject`, and typed in `/tmp` with `PYTHONPATH=myproject` so that Python can find `shop`.

```python example
make_project({
    "shop/__init__.py": "",
    "shop/defaults.toml": 'currency = "GBP"\n',
    "shop/settings.py": """
        from importlib.resources import files

        text = files("shop").joinpath("defaults.toml").read_text()
        print(text.strip())
    """,
})
python_m("shop.settings")
python_m("shop.settings", cwd="..", pythonpath=["myproject"])
```

`files("shop")` returns the folder of the package `shop`, wherever Python imported it from. It also works when a package is imported from a zip file, where `__file__` is not a normal path. The data file must also be listed as package data in the build configuration, so that it is copied when the package is installed.

The package `shop` is installed for other people to use, sometimes as a zip file. Which line in `shop/settings.py` reads `shop/defaults.toml` in every case?

```choice
- `open("shop/defaults.toml").read()`
  : This is relative to the user's working folder, which is not where the package is installed.
- `(Path(__file__).parent / "defaults.toml").read_text()`
  : This works when the package is a normal folder. When the package is imported from a zip file, `__file__` is a path inside the zip file, and `open` cannot read it.
+ `files("shop").joinpath("defaults.toml").read_text()`
  : `importlib.resources` asks the import system for the file, so it works for folders and for zip files, from any working folder.
- `(Path.cwd() / "shop" / "defaults.toml").read_text()`
  : `Path.cwd()` is the user's working folder, not the package folder.
```

---

## Scenario: works in the editor, fails in the terminal

A colleague's project:

```
myproject/
    tools/
        clean.py
        rules.json
```

`clean.py` contains `json.load(open("tools/rules.json"))`. It works when they press "Run" in VS Code with the `myproject` folder open. A teammate runs `cd tools` then `python clean.py` and gets `FileNotFoundError: 'tools/rules.json'`.

What is the best change?

```choice
- Tell the teammate to always run the script from `myproject`
  : This works until the next person, or a scheduled job, runs it from another folder. The script still depends on the working folder.
- Change the path to `"rules.json"`
  : This now works from `tools`, and fails from `myproject`, including the "Run" button in VS Code.
- Add `os.chdir(os.path.dirname(__file__))` at the top of `clean.py`
  : This works, but it changes the working folder for the whole process. Any path that the user types, and any code that imports `clean`, now uses a different folder.
+ Use `Path(__file__).parent / "rules.json"`
  : `rules.json` is part of the program, so its path is built from the location of `clean.py`. It works from any working folder, and does not change the working folder.
```

VS Code started the script in the workspace folder (`myproject`), so the relative path `tools/rules.json` matched. The terminal started it in `tools`. The script had a hidden requirement on the working folder.

---

## Puzzle: two kinds of path

`stamp.py` copies a template that is stored next to the script into an output file that the user names. The user types the output name after the script name. `sys.argv[1]` is that name. Finish the two functions.

- `template_path()` returns the path of `template.txt`, which is in the same folder as `stamp.py`.
- `output_path(arg)` returns the path where the user wants the output, from the command-line argument `arg`.

```python exercise
stamp_source = """
    import sys
    from pathlib import Path

    def template_path():
        return Path("template.txt")

    def output_path(arg):
        return Path(__file__).parent / arg

    if __name__ == "__main__":
        out = output_path(sys.argv[1])
        out.write_text(template_path().read_text())
        print("wrote", out.resolve())
"""
make_project({
    "tool/stamp.py": stamp_source,
    "tool/template.txt": "Hello\n",
    "work/.keep": "",
})
python("../tool/stamp.py", "out.txt", cwd="work")
```

```python tests
def _stamp(cwd, script):
    make_project({
        "tool/stamp.py": stamp_source,
        "tool/template.txt": "Hello\n",
        "work/.keep": "",
    })
    return python(script, "out.txt", cwd=cwd)

def test_from_work():
    "typed in myproject/work, the output goes to work/out.txt"
    r = _stamp("work", "../tool/stamp.py")
    assert r.ok, f"The script ended with: {r.error}"
    assert (ROOT / "work" / "out.txt").exists(), "out.txt is not in myproject/work. The user typed the name while in that folder."

def test_from_root():
    "typed in myproject, the output goes to myproject/out.txt"
    r = _stamp(".", "tool/stamp.py")
    assert r.ok, f"The script ended with: {r.error}"
    assert not (ROOT / "tool" / "out.txt").exists(), "out.txt was written next to stamp.py. Paths that the user types are relative to the working folder."
    assert (ROOT / "out.txt").exists(), "out.txt is not in myproject, the working folder."

def test_from_tool():
    "typed in myproject/tool, the template is found"
    r = _stamp("tool", "stamp.py")
    assert r.ok, f"The script ended with: {r.error}"
    assert (ROOT / "tool" / "out.txt").read_text() == "Hello\n", "The output does not contain the template text."
```

```hint
One function uses the wrong "here". Which path belongs to the program, and which one does the user type?
```

```hint
`template.txt` is part of the program: use `Path(__file__).parent`. The user's argument is relative to the working folder: use `Path(arg)` as it is.
```

```python solution
stamp_source = """
    import sys
    from pathlib import Path

    def template_path():
        return Path(__file__).parent / "template.txt"

    def output_path(arg):
        return Path(arg)

    if __name__ == "__main__":
        out = output_path(sys.argv[1])
        out.write_text(template_path().read_text())
        print("wrote", out.resolve())
"""
make_project({
    "tool/stamp.py": stamp_source,
    "tool/template.txt": "Hello\n",
    "work/.keep": "",
})
python("../tool/stamp.py", "out.txt", cwd="work")
```

---

## Recap

- A relative file path is resolved from the working folder of the process. Imports use `sys.path`, which is a separate rule.
- The program does not choose its working folder. The terminal, the editor, Jupyter, `cron` or Docker sets it.
- For files that are part of the program, build the path from `Path(__file__).parent`, or use `importlib.resources.files("package")` for data inside a package.
- For paths that the user types, use the path as it is. It is relative to the user's working folder.
- `Path(__file__).parents[n]` moves up `n + 1` folders. Keep this calculation in one module, such as `config.py`.
- `os.chdir` changes the working folder for the whole process. Avoid it in library code.
- A notebook has no `__file__`. Its working folder is the notebook's folder by default.
