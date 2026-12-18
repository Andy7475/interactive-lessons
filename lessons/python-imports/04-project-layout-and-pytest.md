---
title: Project layout, pytest and conftest.py
description: Why pytest and python -m pytest differ, what pytest adds to sys.path, conftest.py and fixtures, import modes, duplicate test file names, the src layout, pythonpath and editable installs.
packages: pytest
files: lab.py
---

```python setup
exec(open("lab.py").read())

project = {
    "shop/__init__.py": "",
    "shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "tests/test_prices.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
}

src_project = {
    "src/shop/__init__.py": "",
    "src/shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "tests/test_prices.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
}
```

## Predict

This lesson uses the helpers from lesson 1, and one more: `pytest(...)` imitates the `pytest` command. `pytest(..., module=True)` imitates `python -m pytest`. Both run the real pytest, in this page.

A project has a package and a test folder. Neither command is typed with any setup, and the project is not installed.

```
myproject/
    shop/
        __init__.py
        prices.py
    tests/
        test_prices.py      # from shop.prices import PRICES
```

In `myproject`, `python -m pytest` passes and `pytest` fails with `ModuleNotFoundError: No module named 'shop'`. Why?

```choice
- `pytest` runs the tests in a different order
  : The order of tests does not affect whether `shop` can be imported.
+ `python -m` puts the working folder in `sys.path[0]`, and the `pytest` command does not
  : From lesson 1: with `-m`, `sys.path[0]` is the working folder, `myproject`, which contains `shop`. The `pytest` command is a script in the environment's `bin` folder, so `sys.path[0]` is that folder.
- `pytest` uses a different Python version
  : Both commands use the Python of the same environment here. The difference is `sys.path[0]`.
- `tests` needs an `__init__.py`
  : An `__init__.py` in `tests` changes what pytest adds to `sys.path` (see the next steps), but the cause of the difference is `sys.path[0]`.
```

---

## Run both

```python example
project = {
    "shop/__init__.py": "",
    "shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "tests/test_prices.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
}
make_project(project)
pytest()
pytest(module=True)
```

Every code cell in this lesson defines the dictionary `project` with these files, so later steps can use it.

The pytest documentation says the same: the two commands are equal, except that `python -m pytest` also adds the working folder to `sys.path`.

---

## What pytest adds to `sys.path`

To import a test file, pytest's default import mode, `prepend`, adds a folder to the start of `sys.path`:

1. It starts in the test file's folder.
2. While the folder contains an `__init__.py`, it moves up one folder.
3. It adds the first folder without an `__init__.py` to `sys.path`, and imports the test file with the dotted name from that folder.

pytest does the same for each `conftest.py` file.

```python example
make_project({
    "tests/test_where.py": """
        import sys

        def test_where():
            print("module name:", __name__)
            print("sys.path[0]:", sys.path[0])
    """,
})
pytest("-s")
```

`-s` tells pytest to show the output of `print` in tests. `tests` has no `__init__.py`, so pytest added `tests` itself, and the module name is `test_where`.

---

## Add `tests/__init__.py`

You add an empty `tests/__init__.py` to the project in the first step and run `pytest`. What does pytest add to `sys.path` for `tests/test_prices.py`, and what happens?

```choice
- `tests`, and the test still fails
  : `tests` now has an `__init__.py`, so pytest moves up one more folder.
+ `myproject`, and the test passes
  : `tests` is now a package, so pytest moves up to `myproject`, which has no `__init__.py`. It adds `myproject` to `sys.path`, imports the test as `tests.test_prices`, and `shop` can now be imported.
- Nothing, because pytest ignores `__init__.py` files
  : pytest uses `__init__.py` files to decide the module name and the folder that it adds.
```

```python example
make_project({**project, "tests/__init__.py": ""})
pytest()
```

The test passes, but the reason is not obvious from the project files. The next steps show more cases where a file changes `sys.path` without that being its purpose.

---

## `conftest.py`

A **fixture** is a function marked with `@pytest.fixture`. When a test function has an argument with the same name as a fixture, pytest calls the fixture and passes the return value to the test.

`conftest.py` is a file that pytest loads before it collects tests. It holds fixtures and settings for the tests in its folder and in all subfolders. Tests do not import it. pytest finds the fixture by the name of the test function's argument.

In this example, `tests/conftest.py` defines a fixture `user`. Two tests, in two folders, use it.

```python example
make_project({
    "tests/conftest.py": """
        import pytest

        @pytest.fixture
        def user():
            return "ada"
    """,
    "tests/test_top.py": """
        def test_top(user):
            assert user == "ada"
    """,
    "tests/api/test_api.py": """
        def test_api(user):
            assert user == "ada"
    """,
})
show_tree()
pytest("-v")
```

`tests/api/test_api.py` can use `user`, because `tests/api` is inside the folder of `tests/conftest.py`.

---

## Two fixtures with one name

The project has two conftest files:

```python
# tests/conftest.py
@pytest.fixture
def user():
    return "ada"

# tests/api/conftest.py
@pytest.fixture
def user():
    return "bob"
```

Which value does `user` have in `tests/test_top.py` and in `tests/api/test_api.py`?

```choice
- `"bob"` in both
  : `tests/api/conftest.py` applies only to tests in `tests/api` and below.
+ `"ada"` in `test_top.py`, `"bob"` in `test_api.py`
  : pytest uses the fixture from the closest `conftest.py` above the test. In `tests/api`, the closer definition replaces the one in `tests`.
- An error, because the name `user` is defined twice
  : A `conftest.py` in a subfolder can define a fixture with the same name. That is the normal way to change a fixture for some tests.
- `"ada"` in both
  : The fixture in `tests/api/conftest.py` replaces `"ada"` for the tests in `tests/api`.
```

---

## Share a fixture

Two test files define the same `cart` fixture. Move it into `tests/conftest.py` and remove it from both test files.

```python exercise
files = {
    "tests/conftest.py": """
        import pytest
    """,
    "tests/test_add.py": """
        import pytest

        @pytest.fixture
        def cart():
            return ["apple"]

        def test_add(cart):
            cart.append("pear")
            assert cart == ["apple", "pear"]
    """,
    "tests/test_empty.py": """
        import pytest

        @pytest.fixture
        def cart():
            return ["apple"]

        def test_not_empty(cart):
            assert len(cart) == 1
    """,
}
make_project(files)
pytest()
```

```python tests
def test_passes():
    "pytest passes"
    make_project(files)
    r = pytest()
    assert r.ok, "pytest did not pass:\n" + r.output

def test_one_definition():
    "cart is defined only in tests/conftest.py"
    assert "def cart" in files["tests/conftest.py"], "tests/conftest.py does not define cart."
    for name in ("tests/test_add.py", "tests/test_empty.py"):
        assert "def cart" not in files[name], f"{name} still defines cart."

def test_no_import():
    "the test files do not import conftest"
    for name in ("tests/test_add.py", "tests/test_empty.py"):
        assert "conftest" not in files[name], f"{name} imports conftest. pytest gives fixtures to tests without an import."
```

```hint
Copy the decorator and the function into `tests/conftest.py`, below `import pytest`.
```

```hint
Then delete the fixture from both test files. The tests keep the argument `cart`. Do not add an import.
```

```python solution
files = {
    "tests/conftest.py": """
        import pytest

        @pytest.fixture
        def cart():
            return ["apple"]
    """,
    "tests/test_add.py": """
        def test_add(cart):
            cart.append("pear")
            assert cart == ["apple", "pear"]
    """,
    "tests/test_empty.py": """
        def test_not_empty(cart):
            assert len(cart) == 1
    """,
}
make_project(files)
pytest()
```

Each test gets a new list from the fixture, so the `append` in `test_add` does not change the list in `test_not_empty`.

---

## An empty `conftest.py` in the project root

Many projects have a `conftest.py` in the project root, sometimes empty. With the default import mode, pytest adds the folder of each `conftest.py` to `sys.path`, in the same way as for test files.

```python example
make_project({**project, "conftest.py": ""})
show_tree()
pytest()
```

The project root is now in `sys.path`, so `shop` can be imported. Some projects add this empty file for that reason. It works only with the default import mode. The next steps show why that can matter.

---

## Importing from `conftest.py`

A test file contains:

```python
from conftest import make_user
```

where `make_user` is a plain function in `tests/conftest.py`. The tests pass. Which statement is correct?

```choice
- This is the recommended way to share helper functions
  : The pytest documentation says that `import conftest` can be ambiguous, because other `conftest.py` files can be on `sys.path`. It calls it good practice "to never import anything from a conftest.py file".
+ It works only because pytest added `tests` to `sys.path`, and it fails with `--import-mode=importlib`
  : The import uses the module name `conftest`, which exists only because the default mode added the folder of the conftest file to `sys.path`. If two folders have a `conftest.py`, the name `conftest` can also refer to the wrong file.
- It is needed, because otherwise pytest does not load `conftest.py`
  : pytest loads every `conftest.py` in the test folders by itself.
```

Two better ways to share code between tests:

- A fixture in `conftest.py` that returns the helper function or the object.
- A helper module inside your package, or a separate test-helper package, imported by its full name.

```python example
make_project({
    "tests/conftest.py": """
        def make_user():
            return "ada"
    """,
    "tests/test_user.py": """
        from conftest import make_user

        def test_user():
            assert make_user() == "ada"
    """,
})
pytest()
pytest("--import-mode=importlib")
```

---

## Two test files with one name

In the default mode, a test file in a folder without `__init__.py` is imported by its file name only. Two files with the same name in different folders get the same module name.

```python example
make_project({
    "tests/orders/test_utils.py": "def test_orders(): pass",
    "tests/prices/test_utils.py": "def test_prices(): pass",
})
pytest()
pytest("--import-mode=importlib")
```

Both files are imported as the module `test_utils`. pytest finds that the module `test_utils` already exists from the other file and stops. There are three fixes:

- Use different file names.
- Add `__init__.py` to each test folder, so that the module names are `orders.test_utils` and `prices.test_utils`.
- Use `--import-mode=importlib`, which gives each test file a unique name and does not change `sys.path`.

---

## Import modes

| Mode | Changes `sys.path` | Test files with the same name | Tests can import each other or `conftest` |
|---|---|---|---|
| `prepend` (default) | Adds the folder at the start | Error, unless the folders are packages | Yes |
| `append` | Adds the folder at the end | Error, unless the folders are packages | Yes |
| `importlib` | No | Allowed | No |

The pytest documentation recommends `importlib` for new projects. pytest keeps `prepend` as the default so that existing projects keep working.

With `importlib`, pytest does not add the project root to `sys.path`, so `import shop` must work in another way. The next steps show how.

---

## The src layout

There are two common layouts for a project:

```mermaid
flowchart LR
    subgraph flat["flat layout"]
        A["myproject/"] --> B["shop/"]
        A --> C["tests/"]
    end
    subgraph src["src layout"]
        D["myproject/"] --> E["src/"]
        E --> F["shop/"]
        D --> G["tests/"]
    end
```

In the flat layout, `shop` is in the project root. The project root is in `sys.path` in many situations: `python -m`, the interactive prompt, a notebook in the root, a root `conftest.py`, `tests/__init__.py`. So `import shop` can import the folder in the project, even when you meant to test the installed package. Tests then pass even if a file is missing from the built package.

In the src layout, the `src` folder is never in `sys.path` by accident. `import shop` works only if you install the package or add `src` to `sys.path` on purpose. The pytest documentation recommends the src layout.

```python example
src_project = {
    "src/shop/__init__.py": "",
    "src/shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "tests/test_prices.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
}
make_project(src_project)
pytest(module=True)
```

Even `python -m pytest` fails, because the working folder contains `src`, not `shop`. Every later code cell in this lesson defines `src_project` with these files.

---

## `pythonpath` in `pyproject.toml`

pytest has a setting `pythonpath`. It adds folders, relative to the folder of the configuration file, to `sys.path` before pytest collects any tests.

```python example
make_project({
    **src_project,
    "pyproject.toml": """
        [tool.pytest.ini_options]
        pythonpath = ["src"]
    """,
})
pytest()
```

This affects only pytest. Scripts and notebooks still need the package to be installed.

Another setting, `addopts`, holds command-line options that pytest adds to every run. For example, `addopts = "-v"` makes every run verbose, and `addopts = "--import-mode=importlib"` sets the import mode.

---

## Configure the project

Write the `pyproject.toml` so that the `pytest` command:

- finds `shop` in `src`,
- uses the `importlib` import mode, and
- works when it is typed in `myproject` and when it is typed in `myproject/tests`.

The project has two test files named `test_utils.py`.

```python exercise
pyproject = """
    [tool.pytest.ini_options]
"""
files = {
    "pyproject.toml": pyproject,
    "src/shop/__init__.py": "",
    "src/shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "src/shop/orders.py": "def total(items):\n    return len(items)\n",
    "tests/prices/test_utils.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
    "tests/orders/test_utils.py": """
        from shop.orders import total

        def test_total():
            assert total(["a", "b"]) == 2
    """,
}
make_project(files)
pytest()
```

```python tests
def _project():
    files["pyproject.toml"] = pyproject
    make_project(files)

def test_from_root():
    "pytest passes when typed in myproject"
    _project()
    r = pytest()
    assert r.ok, "pytest typed in myproject did not pass:\n" + r.output

def test_from_tests():
    "pytest passes when typed in myproject/tests"
    _project()
    r = pytest(cwd="tests")
    assert r.ok, "pytest typed in myproject/tests did not pass:\n" + r.output

def test_importlib():
    "the import mode is importlib"
    assert "--import-mode=importlib" in pyproject, (
        "Set the import mode with addopts = \"--import-mode=importlib\".")
```

```hint
Two settings go under `[tool.pytest.ini_options]`: `pythonpath` and `addopts`.
```

```hint
`addopts` holds command-line options that pytest adds to every run. The option for the import mode is `--import-mode=importlib`.
```

```hint
Add the two lines `pythonpath = ["src"]` and `addopts = "--import-mode=importlib"` below `[tool.pytest.ini_options]`.
```

```python solution
pyproject = """
    [tool.pytest.ini_options]
    pythonpath = ["src"]
    addopts = "--import-mode=importlib"
"""
files = {
    "pyproject.toml": pyproject,
    "src/shop/__init__.py": "",
    "src/shop/prices.py": 'PRICES = {"apple": 0.5}\n',
    "src/shop/orders.py": "def total(items):\n    return len(items)\n",
    "tests/prices/test_utils.py": """
        from shop.prices import PRICES

        def test_apple():
            assert PRICES["apple"] == 0.5
    """,
    "tests/orders/test_utils.py": """
        from shop.orders import total

        def test_total():
            assert total(["a", "b"]) == 2
    """,
}
make_project(files)
pytest()
```

pytest finds `pyproject.toml` by searching the working folder and its parents, so the same settings apply when you type `pytest` in `tests`. The paths in `pythonpath` are relative to the folder of `pyproject.toml`, not to the working folder.

---

## Editable installs

The command `pip install -e .` (or `uv sync`, which does an editable install of the project by default) installs the project in editable mode. It does not copy your code into `site-packages`. It adds a small file to `site-packages` that tells Python where `src/shop` is. Then `import shop` works in every Python process of that environment, from any working folder:

| Method | Makes `import shop` work in |
|---|---|
| `python -m ...` from the project root (flat layout) | Only commands typed in the project root |
| `PYTHONPATH=src` | Only processes that have this environment variable |
| pytest `pythonpath = ["src"]` | Only pytest |
| `pip install -e .` | Every process that uses the environment: scripts, tests, notebooks |

A browser page cannot run `pip`, so this lesson cannot show an editable install. It needs a `pyproject.toml` with a `[build-system]` and a `[project]` table.

A notebook in `myproject/notebooks` must import `shop` from `myproject/src/shop`. What is the best method?

```choice
- `sys.path.append("../src")` in the first cell
  : This depends on the working folder of the kernel. It fails if the notebook is opened from another folder, or moved.
+ Install the project in editable mode, in the environment that the notebook's kernel uses
  : The kernel then imports `shop` like any installed package, from any folder. Changes to the code are used after a kernel restart or `%autoreload`.
- Move the notebook into `src`
  : With the kernel started in `src`, `import shop` works, but notebooks are then inside the source folder, and the data paths change.
- Copy `shop` into the `notebooks` folder
  : Then there are two copies of the code, and changes to one are not in the other.
```

---

## Scenario: a `sys.path` change in `conftest.py`

A project has the flat layout. `tests/conftest.py` starts with:

```python
import os, sys
sys.path.insert(0, os.path.abspath(".."))
```

The developer types `cd tests`, then `pytest`, and all tests pass. In CI, the job runs `pytest` in the project root and every test fails with `ModuleNotFoundError: No module named 'shop'`.

What is the cause, and what is the best change?

```choice
- CI uses an older pytest. Pin the pytest version
  : The pytest version does not change how `os.path.abspath("..")` is computed.
- Change `".."` to `"."`
  : Now the tests pass in CI and fail when typed in `tests`. The path still depends on the working folder.
- Change it to `os.path.dirname(os.path.dirname(__file__))`
  : This works from any folder, because it is built from `__file__`. But it is still a `sys.path` change hidden in a test file, and the project can still import the local folder instead of the installed package.
+ `".."` is relative to the working folder. Remove the line, use the src layout, and set `pythonpath = ["src"]` or install the project in editable mode
  : From `tests`, `..` is the project root. From the project root, `..` is its parent. The configuration in `pyproject.toml` (or an editable install) works from any folder and is visible to anyone who reads the project settings.
```

---

## Recap

- `pytest` and `python -m pytest` differ only in `sys.path[0]`: `python -m pytest` adds the working folder.
- In the default `prepend` mode, pytest adds to `sys.path` the first folder above each test file and each `conftest.py` that has no `__init__.py`. A root `conftest.py` or a `tests/__init__.py` can therefore make `import shop` work.
- `conftest.py` holds fixtures for its folder and all subfolders. A closer `conftest.py` replaces a fixture with the same name. Tests do not import `conftest`.
- Test files with the same name in different folders fail in the default mode. Use packages or `--import-mode=importlib`.
- `importlib` mode does not change `sys.path`. The pytest documentation recommends it for new projects.
- A recommended setup: the src layout, a `tests` folder beside `src`, and either an editable install or `pythonpath = ["src"]` with `addopts = "--import-mode=importlib"` in `[tool.pytest.ini_options]`.
- Do not change `sys.path` in `conftest.py` or in test files.

The last lesson is a capstone challenge that uses ideas from the whole course.
