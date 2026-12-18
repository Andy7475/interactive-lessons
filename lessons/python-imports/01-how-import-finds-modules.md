---
title: How import finds a module
description: sys.path and sys.modules, what sets sys.path[0], python file.py against python -m, shadowing, __name__ and circular imports.
files: lab.py
---

```python setup
exec(open("lab.py").read())
```

## The question

Here is a small project. `main.py` imports `helpers.py`, which is in the same folder.

```
myproject/
    app/
        helpers.py      # def add(a, b): return a + b
        main.py         # import helpers
                        # print("total:", helpers.add(2, 3))
```

You open a terminal in the `myproject` folder and type `python app/main.py`. The working folder is `myproject`, and `helpers.py` is not in that folder.

Does `import helpers` find `helpers.py`?

```choice
+ Yes
  : Python searches the folder that contains the script (`app`), not the folder you typed the command in. `helpers.py` is in `app`, so the import works.
- No, because `helpers.py` is not in the working folder
  : This is the most common belief about imports. For `python app/main.py`, Python does not search the working folder at all. It searches the folder that contains the script.
- Only if `app` has an `__init__.py` file
  : `__init__.py` makes `app` a package. It does not change how `import helpers` is found when `main.py` runs as a script.
```

---

## How the commands run in this page

A web page cannot open a terminal. This lesson uses helper functions that do the same thing as a terminal command, inside the Python process in this page:

| Helper | Terminal command it imitates |
|---|---|
| `make_project({...})` | Creates the files in a new, empty folder `/tmp/myproject`. |
| `show_tree()` | Lists the files, like `tree`. |
| `python("app/main.py", cwd=".")` | `python app/main.py`, typed in the folder `cwd`. |
| `python_m("app.main", cwd=".")` | `python -m app.main`, typed in the folder `cwd`. |
| `python("app/main.py", "out.txt")` | `python app/main.py out.txt`: extra arguments go to `sys.argv`. |
| `python(..., pythonpath=["src"])` | `PYTHONPATH=src python ...`: the environment variable `PYTHONPATH` is set. |

`cwd` is relative to the project folder. The default `"."` is the project folder itself.

Before each run, a helper sets the working folder and `sys.path` to the values that the real command gives a new Python process. It also removes the project's modules from `sys.modules`. After the run, it puts the old values back. Each helper prints the command, then the output. The line `myproject/app$` means that the command was typed in the folder `myproject/app`.

Every code cell in this lesson runs this line first:

```python
exec(open("lab.py").read())
```

To read the helper code, run this:

```python example
print(open("lab.py").read())
```

---

## Run it from two folders

This creates the project from the first step. Then it runs the script three times: typed in `myproject`, typed in `myproject/app`, and typed in `/tmp`.

```python example
make_project({
    "app/main.py": """
        import helpers
        print("total:", helpers.add(2, 3))
    """,
    "app/helpers.py": """
        def add(a, b):
            return a + b
    """,
})
python("app/main.py")
python("main.py", cwd="app")
python("myproject/app/main.py", cwd="..")
```

All three work. The working folder is different each time, but the script is the same file, so Python searches the same folder each time.

---

## What `import helpers` does

When Python runs `import helpers`, it does these steps:

1. It looks for the name `helpers` in the dictionary `sys.modules`. This dictionary holds every module that this process has already imported. If the name is there, Python uses that module and stops.
2. Otherwise, it goes through the list `sys.path`, in order. In each folder in the list, it looks for `helpers.py` or a folder `helpers/`. It uses the first match.
3. It creates a new module object, stores it in `sys.modules["helpers"]`, then runs the file from top to bottom.
4. It assigns the module object to the name `helpers` in the code that ran the import.

If no folder in `sys.path` has a match, Python raises `ModuleNotFoundError`.

```mermaid
flowchart TD
    A["import helpers"] --> B{"'helpers' in sys.modules?"}
    B -- yes --> F["use that module"]
    B -- no --> C["check each folder in sys.path, in order"]
    C -- "found helpers.py or helpers/" --> D["create module, add it to sys.modules, run the file"]
    C -- "no folder has it" --> E["ModuleNotFoundError"]
    D --> F
```

`sys.path` usually contains, in this order:

1. One entry that depends on how you started Python. This is `sys.path[0]`.
2. The folders in the environment variable `PYTHONPATH`, if it is set.
3. The standard library folders.
4. The `site-packages` folder, which holds the packages that `pip` installed.

---

## What sets `sys.path[0]`

`sys.path[0]` is the only entry that depends on how you start Python.

| How you start Python | `sys.path[0]` |
|---|---|
| `python path/to/script.py` | The folder that contains `script.py` |
| `python -m package.module` | The working folder |
| `python` (interactive), `python -c "..."` | `''`, which means the working folder |
| A Jupyter notebook | The working folder of the kernel, which is usually the notebook's folder |
| The `pytest` command | The folder that contains the `pytest` program, for example `.venv/bin` |

This script prints `sys.path[0]`. It runs three times: as a script, with `-m` from `myproject`, and with `-m` from `myproject/app`.

```python example
make_project({
    "app/main.py": """
        import sys
        print("sys.path[0] =", sys.path[0])
    """,
})
python("app/main.py")
python_m("app.main")
python_m("main", cwd="app")
```

---

## Predict `sys.path[0]`

The project has `scripts/report.py`. You type this in the folder `/tmp/myproject/scripts`:

```
python -m report
```

What is `sys.path[0]`?

```choice
+ `/tmp/myproject/scripts`
  : With `-m`, Python puts the working folder first in `sys.path`. Here the working folder is `scripts`.
- `/tmp/myproject`
  : This would be true if you typed `python -m scripts.report` in `/tmp/myproject`. Python does not search for a project root.
- `''`
  : The empty string is used by the interactive prompt and by `python -c`. `-m` puts the full path of the working folder.
- The folder that contains `python`
  : The folder of the Python program is not searched. Only the folder of a script is, and only for `python script.py`.
```

---

## A script in a subfolder

This is the most common import error in projects that have a `scripts` folder. `report.py` imports `shop.prices`. `shop` is a **package**: a folder of modules with an `__init__.py` file. Lesson 3 explains packages. Here you only need to know that `import shop` searches `sys.path` for the folder `shop`.

```python exercise
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": """
        PRICES = {"apple": 0.5, "pear": 0.75}
    """,
    "scripts/report.py": """
        from shop.prices import PRICES
        print("items:", len(PRICES))
    """,
})

# You are in the folder /tmp/myproject. Change only the command below.
result = python("scripts/report.py")
```

```python tests
def test_runs():
    "the report runs without an import error"
    assert result.ok, f"The command `{result.command}` ended with: {result.error}"

def test_from_root():
    "the command is typed in the project root"
    assert result.cwd == "myproject", f"The command was typed in {result.cwd}. Keep the project root as the working folder, and change the command."

def test_prints_items():
    "the report prints the number of items"
    assert "items: 2" in result.output, f"The output is {result.output!r}. Expected it to contain 'items: 2'."
```

```hint
With `python scripts/report.py`, `sys.path[0]` is the `scripts` folder. `shop` is not in that folder.
```

```hint
Which command puts the working folder (the project root) into `sys.path[0]`?
```

```hint
Use `python_m` with the dotted module name. The module name has no `/` and no `.py`.
```

```python solution
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": """
        PRICES = {"apple": 0.5, "pear": 0.75}
    """,
    "scripts/report.py": """
        from shop.prices import PRICES
        print("items:", len(PRICES))
    """,
})

# You are in the folder /tmp/myproject. Change only the command below.
result = python_m("scripts.report")
```

---

## Why not add the folder to `sys.path`?

A common fix for the last error is to put this at the top of `report.py`:

```python
import sys
sys.path.append("..")
```

Which statement about this line is correct?

```choice
- It always adds the project root, because `..` is the parent of the script's folder
  : Relative paths in `sys.path` are relative to the working folder, not to the script. `..` is the parent of the folder where you typed the command.
+ It works only when you run the script from inside `scripts`
  : `..` is resolved from the working folder each time Python searches. From `scripts`, `..` is the project root. From the project root, `..` is `/tmp`, which does not contain `shop`.
- It is the method that PEP 8 recommends
  : PEP 8 does not recommend changing `sys.path`. Changes to `sys.path` inside code make imports depend on where and how the code is started.
- It has no effect, because `sys.path` cannot be changed while Python runs
  : `sys.path` is a normal list. Python reads it at each import, so a change does have an effect.
```

Each `sys.path` change in a file makes the imports depend on how the program was started. The reliable methods are `python -m` from the project root, or installing the project (lesson 4).

---

## A module runs once

Python runs a module's file the first time it is imported. Later imports find the module in `sys.modules` and do not run the file again.

```python example
make_project({
    "counter.py": """
        print("counter.py is running")
        count = 0
    """,
    "a.py": """
        import counter
        counter.count += 1
    """,
    "main.py": """
        import counter
        import a
        import counter
        print("count:", counter.count)
    """,
})
python("main.py")
```

The text `counter.py is running` appears once. `main.py` and `a.py` both get the same module object, so the change that `a.py` makes is visible in `main.py`.

---

## Editing a file in a notebook

You work in a Jupyter notebook. A cell runs `import helpers`. You then fix a bug in `helpers.py`, save the file, and run the cell `import helpers` again.

Which version of `helpers` does the notebook use?

```choice
- The fixed version, because `import` reads the file again
  : `import` checks `sys.modules` first. The module is there from the first import, so Python does not read the file again.
+ The old version, until you restart the kernel or reload the module
  : The kernel is one Python process. The old module object stays in `sys.modules`. `importlib.reload(helpers)` runs the file again, and the IPython command `%autoreload 2` does this for you before each cell.
- An error, because a module cannot be imported twice
  : Importing a module that is already imported is allowed. The second import returns the module from `sys.modules`.
```

`importlib.reload` updates the module object, but objects created before the reload, such as class instances, still use the old code. A kernel restart is the only complete reset.

---

## A file with the same name as a module

The module search uses the first match in `sys.path`. `sys.path[0]` comes before the standard library.

```python example
make_project({
    "random.py": """
        # My notes on random numbers
        print("this is myproject/random.py")
    """,
    "game.py": """
        import random
        print(random.randint(1, 6))
    """,
})
python("game.py")
```

`import random` found `myproject/random.py` first. That file has no `randint`.

In a terminal, Python 3.13 and later add a hint to this error message: `(consider renaming '/tmp/myproject/random.py' since it has the same name as the standard library module named 'random' ...)`. The helper in this page cannot show the hint, because Python decides whether to show it from the `sys.path[0]` that the process started with. Older Python versions do not show the hint.

The same problem occurs with a file or folder named after an installed package, such as `pandas.py`, `requests.py` or a folder `test/`.

---

## Fix the name clash

The project has a file `email.py` that contains the code for writing emails. `send.py` uses it. Python's standard library also has a package `email`.

Rename the file to `mailer.py`, and change the import in `send.py` to match.

```python exercise
files = {
    "email.py": """
        def make_message(to):
            return "To: " + to
    """,
    "send.py": """
        import email
        print(email.make_message("ada@example.com"))
    """,
}
make_project(files)
result = python("send.py")
```

```python tests
def test_no_email_file():
    "the project has no file named email.py"
    assert "email.py" not in files, "The file email.py still exists. Rename it to mailer.py."

def test_runs():
    "send.py runs"
    make_project(files)
    r = python("send.py")
    assert r.ok, f"send.py ended with: {r.error}"
    assert "To: ada@example.com" in r.output, f"The output is {r.output!r}. Expected 'To: ada@example.com'."
```

```hint
In the dictionary, the key is the file name. Change the key `"email.py"` to `"mailer.py"`.
```

```hint
`send.py` must also use the new name: `import mailer` and `mailer.make_message(...)`.
```

```python solution
files = {
    "mailer.py": """
        def make_message(to):
            return "To: " + to
    """,
    "send.py": """
        import mailer
        print(mailer.make_message("ada@example.com"))
    """,
}
make_project(files)
result = python("send.py")
```

---

## `__name__`

Each module has a variable `__name__`. When a file is imported, `__name__` is the module's name, for example `"helpers"`. When a file is run as the program, with `python file.py` or `python -m module`, `__name__` is `"__main__"`.

```python example
make_project({
    "tools.py": """
        print("tools.py: __name__ is", repr(__name__))
        def double(x):
            return 2 * x
        if __name__ == "__main__":
            print("tools.py is the program, so the test line runs:", double(21))
    """,
    "main.py": """
        import tools
        print("main.py: __name__ is", repr(__name__))
    """,
})
python("tools.py")
python("main.py")
```

The check `if __name__ == "__main__":` stops the code below it from running when another file imports `tools`.

---

## Predict the output

`clean.py` is:

```python
print("start")
def tidy(s):
    return s.strip()
print("cleaned:", tidy("  a  "))
```

`main.py` is:

```python
from clean import tidy
print("main:", tidy(" b "))
```

What does `python main.py` print?

```choice
- `main: b`
  : `from clean import tidy` imports the whole module `clean` first. That runs every line of `clean.py`, including both `print` calls.
+ `start`, then `cleaned: a`, then `main: b`
  : Importing `clean` runs all of `clean.py`. The two `print` calls in `clean.py` are not inside `if __name__ == "__main__":`, so they run on import.
- `start`, then `main: b`
  : Python does not skip lines on import. `print("cleaned: ...")` also runs.
```

`from clean import tidy` runs the whole file `clean.py`, then copies the name `tidy` into `main.py`. It does not run only the function.

---

## Circular imports

Two modules that import each other cause a problem when one of them uses a name from the other at import time.

```python example
make_project({
    "models.py": """
        from validators import check_name
        DEFAULT_NAME = "unknown"
    """,
    "validators.py": """
        from models import DEFAULT_NAME
        def check_name(name):
            return name or DEFAULT_NAME
    """,
    "main.py": """
        import models
    """,
})
python("main.py")
```

The order of events:

1. `main.py` imports `models`. Python adds an empty `models` module to `sys.modules` and starts to run `models.py`.
2. Line 1 of `models.py` imports `validators`. Python starts to run `validators.py`.
3. Line 1 of `validators.py` runs `from models import DEFAULT_NAME`. `models` is in `sys.modules`, but line 2 of `models.py` has not run yet, so the module has no `DEFAULT_NAME`. Python raises `ImportError ... partially initialized module`.

---

## Fix a circular import

Which change fixes the error above and keeps the code easy to follow?

```choice
- Swap the two lines in `models.py`
  : This works for this example, but the code now depends on line order. A later edit can break it again.
- Change `main.py` to import `validators` first
  : This moves the error. `validators` then imports `models`, which imports `validators` while it is partially initialized, and `check_name` is not yet defined.
+ Move `DEFAULT_NAME` into a third module, for example `constants.py`, that both modules import
  : Now no two modules import each other. A cycle of imports usually means that two modules share something that belongs in its own module.
- Add `sys.path.append(".")` to both files
  : The error is not about finding a file. Both files were found. The error is the order in which they run.
```

Another fix is to import inside the function that needs the name, so that the import runs when the function is called, not at import time.

---

## Puzzle: predict `sys.path[0]`

Finish the function. It receives a command and the working folder (both as strings, with absolute paths), and returns what `sys.path[0]` will be. It must also handle a script path with `..` in it.

The module `posixpath` works with paths written with `/`. `posixpath.join(a, b)` joins two paths, `posixpath.dirname(p)` removes the last part of a path, and `posixpath.normpath(p)` removes `..` parts.

The commands have one of these forms:

- `python <script path>`, where the script path is relative to the working folder
- `python -m <module>`
- `python -c <code>`

```python exercise
import posixpath

def first_path_entry(command, cwd):
    parts = command.split()
    if parts[1] == "-m":
        return cwd
    if parts[1] == "-c":
        return cwd
    script = posixpath.join(cwd, parts[1])
    return script
```

```python tests
def test_script_in_cwd():
    "python main.py, typed in /p, gives /p"
    got = first_path_entry("python main.py", "/p")
    assert got == "/p", f"Got {got!r}. Expected '/p': the folder that contains the script."

def test_script_in_subfolder():
    "python app/main.py, typed in /p, gives /p/app"
    got = first_path_entry("python app/main.py", "/p")
    assert got == "/p/app", f"Got {got!r}. Expected '/p/app'."

def test_dash_m():
    "python -m app.main, typed in /p, gives /p"
    got = first_path_entry("python -m app.main", "/p")
    assert got == "/p", f"Got {got!r}. Expected '/p': with -m, the working folder."

def test_dash_m_dots_are_not_folders():
    "python -m app.main, typed in /p/app, gives /p/app"
    got = first_path_entry("python -m app.main", "/p/app")
    assert got == "/p/app", f"Got {got!r}. Expected '/p/app'. Python does not look for a project root."

def test_dash_c():
    "python -c, typed in /p, gives the empty string"
    got = first_path_entry("python -c pass", "/p")
    assert got == "", f"Got {got!r}. Expected '' (the empty string), which means the working folder."

def test_script_in_parent():
    "python ../tools/run.py, typed in /p/app, gives /p/tools"
    got = first_path_entry("python ../tools/run.py", "/p/app")
    assert got == "/p/tools", f"Got {got!r}. Expected '/p/tools'. Use posixpath.normpath to remove '..'."
```

```hint
Two branches are wrong. Which command gives the empty string, and which gives a script's folder?
```

```hint
For a script, join the working folder and the script path, call `normpath`, then call `dirname`.
```

```python solution
import posixpath

def first_path_entry(command, cwd):
    parts = command.split()
    if parts[1] == "-m":
        return cwd
    if parts[1] == "-c":
        return ""
    script = posixpath.normpath(posixpath.join(cwd, parts[1]))
    return posixpath.dirname(script)
```

---

## Recap

- `import x` first checks `sys.modules`. If `x` is not there, Python searches the folders in `sys.path` in order and runs the first `x.py` or `x/` that it finds, once.
- `sys.path[0]` depends on the command. `python path/script.py` gives the script's folder. `python -m module` gives the working folder. The interactive prompt gives `''`.
- A script in a subfolder cannot import a package in the project root with `python scripts/report.py`. Run `python -m scripts.report` from the root instead of changing `sys.path`.
- A file in your project with the same name as a module, such as `random.py` or `email.py`, is found first and hides that module.
- Importing a module runs all of its top-level code. Put code that only the program should run under `if __name__ == "__main__":`.
- A notebook keeps imported modules until you reload them or restart the kernel.
- Two modules that import names from each other at import time fail with a "partially initialized module" error. Move the shared names into a third module.
