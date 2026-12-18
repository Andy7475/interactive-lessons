---
title: Packages, absolute and relative imports
description: What a package is, __init__.py, __package__, absolute against relative imports, the "no known parent package" error, python -m with packages, __main__.py and namespace packages.
files: lab.py
---

```python setup
exec(open("lab.py").read())
```

## Predict the order

This lesson uses the helpers from lesson 1: `make_project`, `show_tree`, `python` and `python_m`.

A **package** is a folder of modules that Python imports with a dotted name. The folder `shop` below is a package.

```python
# shop/__init__.py
print("A: shop/__init__.py")

# shop/prices.py
print("B: shop/prices.py")
PRICES = {"apple": 0.5}

# main.py
print("C: main.py starts")
import shop.prices
print("D: main.py ends")
```

In what order do the lines print for `python main.py`?

```choice
- C, B, D
  : `import shop.prices` first imports the package `shop`, which runs `shop/__init__.py`.
+ C, A, B, D
  : To import `shop.prices`, Python first imports `shop`, which runs `__init__.py`. Then it imports `shop.prices`.
- A, B, C, D
  : Nothing runs before `main.py` starts. The package is imported when the line `import shop.prices` runs.
- C, B, A, D
  : The parent package is always imported before its submodules.
```

Check it:

```python example
make_project({
    "shop/__init__.py": 'print("A: shop/__init__.py")',
    "shop/prices.py": 'print("B: shop/prices.py")\nPRICES = {"apple": 0.5}',
    "main.py": 'print("C: main.py starts")\nimport shop.prices\nprint("D: main.py ends")',
})
python("main.py")
```

---

## A module knows its package

When Python imports a module from a package, it sets two variables in the module:

- `__name__`: the full dotted name, for example `"shop.orders.create"`.
- `__package__`: the name of the package that contains the module, for example `"shop.orders"`.

```python example
make_project({
    "shop/__init__.py": "",
    "shop/orders/__init__.py": "",
    "shop/orders/create.py": """
        print("__name__    =", repr(__name__))
        print("__package__ =", repr(__package__))
    """,
    "main.py": "import shop.orders.create",
})
show_tree()
python("main.py")
python_m("shop.orders.create")
python("shop/orders/create.py")
```

The three runs give different values:

| Command | `__name__` | `__package__` |
|---|---|---|
| imported as `shop.orders.create` | `'shop.orders.create'` | `'shop.orders'` |
| `python -m shop.orders.create` | `'__main__'` | `'shop.orders'` |
| `python shop/orders/create.py` | `'__main__'` | `None` |

With `python path/to/file.py`, Python runs the file as a single script. It does not know that the file is in a package, even if every folder has an `__init__.py`.

---

## Absolute and relative imports

Inside `shop/orders/create.py`, these two lines import the same module:

```python
from shop.prices import PRICES      # absolute: the full name from the top of the package
from ..prices import PRICES          # relative: starts from this module's package
```

In a relative import, the dots count packages:

| Dots | Meaning, in module `shop.orders.create` | Result |
|---|---|---|
| `.` | the current package, `shop.orders` | `from .tax import rate` is `shop.orders.tax` |
| `..` | the parent package, `shop` | `from ..prices import PRICES` is `shop.prices` |
| `...` | the parent of `shop` | an error, because `shop` is the top package |

PEP 8, Python's style guide, says:

- Absolute imports are recommended. A reader sees the full location of each name, and the line is the same in every file.
- Explicit relative imports (with dots) are acceptable, especially in a large package where the absolute names are long.
- Implicit relative imports, such as `import prices` to mean `shop.prices`, were removed in Python 3 (PEP 328).

---

## Count the dots

The module `shop/orders/create.py` contains:

```python
from .prices import PRICES
```

Which module does Python try to import?

```choice
- `shop.prices`
  : One dot means the current package. The current package of `shop.orders.create` is `shop.orders`, not `shop`.
+ `shop.orders.prices`
  : `.` is the current package, `shop.orders`. There is no `shop/orders/prices.py`, so this raises `ModuleNotFoundError: No module named 'shop.orders.prices'`.
- `prices`, from the folder `shop/orders`
  : A relative import is not a search in a folder. Python builds a full module name from `__package__` and then imports that name.
```

---

## How Python resolves a relative import

Python does not look at the file's folder for a relative import. It uses the module's `__package__`:

```mermaid
flowchart LR
    A["from ..prices import PRICES"] --> B["read __package__<br/>'shop.orders'"]
    B --> C["remove one name for each dot after the first<br/>'shop'"]
    C --> D["add the name<br/>'shop.prices'"]
    D --> E["import 'shop.prices' with sys.path"]
```

If `__package__` is `None` or `''`, Python cannot do the first step. The error is:

```
ImportError: attempted relative import with no known parent package
```

```python example
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5}",
    "shop/report.py": """
        from .prices import PRICES
        print("items:", len(PRICES))
    """,
})
python("shop/report.py")
python_m("shop.report")
```

---

## Why the error?

You run `python shop/report.py` and get "attempted relative import with no known parent package". `shop` has an `__init__.py`. Why does Python not know the parent package?

```choice
- `shop/__init__.py` is empty
  : An empty `__init__.py` is normal. The content of `__init__.py` does not affect relative imports.
+ A file run as `python path/file.py` is a script with `__package__` set to `None`
  : Python sets `__package__` from the module name that it imported. A script is not imported by a dotted name, so it has no package. `python -m shop.report` imports it as `shop.report`.
- Relative imports only work in Python 2
  : Python 3 supports explicit relative imports with dots. It removed implicit relative imports.
- The working folder is wrong
  : The working folder does not set `__package__`. `python shop/report.py` gives the same error from every folder.
```

The fix is not to change the import. Run the module as part of its package, with `python -m shop.report` from the folder that contains `shop`.

---

## An import from Python 2

This package worked in Python 2. In Python 3, `python -m shop.report` fails.

Fix the import line in `shop/report.py`. Use either an absolute import or an explicit relative import.

```python exercise
report_source = """
    import prices

    print("items:", len(prices.PRICES))
"""
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5, 'pear': 0.75}",
    "shop/report.py": report_source,
})
python_m("shop.report")
```

```python tests
def _project():
    make_project({
        "shop/__init__.py": "",
        "shop/prices.py": "PRICES = {'apple': 0.5, 'pear': 0.75}",
        "shop/report.py": report_source,
    })

def test_dash_m():
    "python -m shop.report runs"
    _project()
    r = python_m("shop.report")
    assert r.ok, f"python -m shop.report ended with: {r.error}"
    assert "items: 2" in r.output, f"The output is {r.output!r}. Expected 'items: 2'."

def test_imported():
    "another module can import shop.report"
    _project()
    (ROOT / "main.py").write_text("import shop.report\n")
    r = python("main.py")
    assert r.ok, f"python main.py (which imports shop.report) ended with: {r.error}"

def test_no_path_change():
    "the fix does not change sys.path"
    assert "sys.path" not in report_source, "Fix the import statement, not sys.path."
```

```hint
`import prices` searches `sys.path` for a top-level module named `prices`. The project root is on `sys.path`, but `shop/` is not.
```

```hint
The full name of the module is `shop.prices`.
```

```hint
Use `from shop import prices` or `from . import prices`. Both keep the line `prices.PRICES` working.
```

```python solution
report_source = """
    from shop import prices

    print("items:", len(prices.PRICES))
"""
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5, 'pear': 0.75}",
    "shop/report.py": report_source,
})
python_m("shop.report")
```

Note that `python shop/report.py` would make `import prices` work, because `sys.path[0]` is then `shop/`. That is why this kind of import can work for one person and fail for another.

---

## Start in the right folder

`shop/orders/create.py` contains `from ..prices import PRICES`. You type this in the folder `myproject/shop`:

```
python -m orders.create
```

What happens?

```choice
- It works, because `-m` sets `__package__`
  : `-m` sets `__package__` from the name you type. Here the name is `orders.create`, so `__package__` is `orders`.
+ `ImportError: attempted relative import beyond top-level package`
  : From `myproject/shop`, the module name is `orders.create`. Its package is `orders`. `..` asks for the parent of `orders`, and there is none.
- `ModuleNotFoundError: No module named 'orders'`
  : With `-m`, `sys.path[0]` is the working folder, `myproject/shop`, which contains `orders`. The import of `orders` works. The relative import inside it fails.
```

```python example
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5}",
    "shop/orders/__init__.py": "",
    "shop/orders/create.py": """
        from ..prices import PRICES
        print("ok:", PRICES)
    """,
})
python_m("orders.create", cwd="shop")
python_m("shop.orders.create")
```

The package names come from the module name that Python imported, and that name depends on the folder in `sys.path`. Run `-m` from the folder that contains the top package.

---

## The `-m` argument

You are in `myproject`. Which command runs `shop/orders/create.py` as the module `shop.orders.create`?

```choice
- `python -m shop/orders/create.py`
  : `-m` takes a module name, not a file path. Python reports `No module named 'shop/orders/create'`.
- `python -m shop.orders.create.py`
  : Python reads `.py` as a submodule named `py`. It imports and runs `shop.orders.create`, then raises an error because `create` is not a package. Python suggests the name without `.py`.
+ `python -m shop.orders.create`
  : A module name uses dots between the parts and has no `.py`.
- `python shop.orders.create`
  : Without `-m`, Python expects a file path, and there is no file named `shop.orders.create`.
```

---

## `__main__.py`

If a package contains a file `__main__.py`, `python -m package` runs it. This gives the package a command.

```python example
make_project({
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5, 'pear': 0.75}",
    "shop/__main__.py": """
        from shop.prices import PRICES
        for name, price in PRICES.items():
            print(name, price)
    """,
})
python_m("shop")
```

Which files run, and in which order, for `python -m shop` in this example?

```choice
- Only `shop/__main__.py`
  : `shop/__main__.py` is a module of the package `shop`, so Python imports `shop` first, which runs `shop/__init__.py`.
+ `shop/__init__.py`, then `shop/__main__.py`
  : Python imports the package `shop` (running `__init__.py`), then runs `shop.__main__` as the program, with `__name__` set to `"__main__"`.
- Only `shop/__init__.py`
  : For `python -m package`, Python runs `package/__main__.py`. If there is no `__main__.py`, it reports an error.
```

An installed package can also define a command name in `pyproject.toml`, under `[project.scripts]`. For example, `shop = "shop.__main__:main"` creates a command `shop` that calls the function `main`. The command imports the package by its name, so relative imports in the package work.

---

## A folder without `__init__.py`

You forget to create `shop/__init__.py`. The rest of the project is the same. Does `import shop.prices` work?

```choice
- No, Python 3 needs `__init__.py` in every package
  : Since Python 3.3 (PEP 420), a folder without `__init__.py` can be imported as a namespace package.
+ Yes, as a namespace package, but some tools handle it differently
  : Python imports it. But setuptools' `find_packages()` only includes folders that have an `__init__.py`, so the folder can be missing from the built package. pytest and type checkers also use `__init__.py` files to decide module names.
- Yes, and there is no difference from a normal package
  : A namespace package has no `__init__.py` code. Folders with the same name in two `sys.path` entries are combined into one package, which can import a module from a place you did not expect.
```

Namespace packages exist so that separate distributions can install modules into one package name, for example `google.cloud.storage` and `google.cloud.bigquery`. For your own project, add an `__init__.py` to every package folder.

---

## Scenario: an `__init__.py` that imports too much

To let users type `from shop import create_order`, a developer changes `shop/__init__.py`:

```python
# shop/__init__.py
from shop.orders import create_order
TAX_RATE = 0.2
```

```python
# shop/orders.py
from shop import TAX_RATE

def create_order(price):
    return price * (1 + TAX_RATE)
```

Now `import shop` fails with `ImportError: cannot import name 'TAX_RATE' from partially initialized module 'shop'`. What is the best fix?

```choice
- Replace `from shop import TAX_RATE` with `from . import TAX_RATE`
  : The relative import refers to the same module, `shop`, which is still partially initialized. The error is the same.
- Delete `shop/__init__.py`
  : Then `shop` is a namespace package, `TAX_RATE` has no place to live, and `from shop import create_order` no longer works.
+ Move `TAX_RATE` into its own module, such as `shop/settings.py`, and import it from there in `orders.py`
  : `__init__.py` runs before any submodule of `shop`. If it imports a submodule that imports a name from `__init__.py`, the name is not defined yet. A separate module removes the cycle.
- Move the line `TAX_RATE = 0.2` above the import in `__init__.py`
  : This works, but the code now depends on line order. Keep `__init__.py` to imports of public names, and define values in submodules.
```

```python example
make_project({
    "shop/__init__.py": "from shop.orders import create_order\n",
    "shop/settings.py": "TAX_RATE = 0.2\n",
    "shop/orders.py": """
        from shop.settings import TAX_RATE

        def create_order(price):
            return price * (1 + TAX_RATE)
    """,
    "main.py": "from shop import create_order\nprint(create_order(10))",
})
python("main.py")
```

---

## Puzzle: imports in a subpackage

`shop/orders/create.py` needs `PRICES` from `shop/prices.py` and `rate` from `shop/orders/tax.py`. Fix its two import lines so that:

- `python -m shop.orders.create` works from `myproject`, and
- another module can `import shop.orders.create`.

```python exercise
create_source = """
    from .prices import PRICES
    import tax

    def total(item):
        return PRICES[item] * (1 + tax.rate)

    if __name__ == "__main__":
        print("apple:", total("apple"))
"""
files = {
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5}",
    "shop/orders/__init__.py": "",
    "shop/orders/tax.py": "rate = 0.2",
    "shop/orders/create.py": create_source,
    "check.py": "from shop.orders.create import total\nprint('check:', total('apple'))",
}
make_project(files)
python_m("shop.orders.create")
python("check.py")
```

```python tests
def _project():
    files["shop/orders/create.py"] = create_source
    make_project(files)

def test_dash_m():
    "python -m shop.orders.create works"
    _project()
    r = python_m("shop.orders.create")
    assert r.ok, f"python -m shop.orders.create ended with: {r.error}"
    assert "apple: 0.6" in r.output, f"The output is {r.output!r}. Expected 'apple: 0.6'."

def test_imported():
    "check.py can import shop.orders.create"
    _project()
    r = python("check.py")
    assert r.ok, f"python check.py ended with: {r.error}"

def test_no_sys_path():
    "the fix does not change sys.path"
    assert "sys.path" not in create_source, "Fix the import lines, not sys.path."
```

```hint
`create.py` is in the package `shop.orders`. `prices.py` is in `shop`. `tax.py` is in `shop.orders`.
```

```hint
Relative: `..` is `shop`, `.` is `shop.orders`. Absolute: write the full names.
```

```hint
`from ..prices import PRICES` and `from . import tax`. Or: `from shop.prices import PRICES` and `from shop.orders import tax`.
```

```python solution
create_source = """
    from shop.prices import PRICES
    from shop.orders import tax

    def total(item):
        return PRICES[item] * (1 + tax.rate)

    if __name__ == "__main__":
        print("apple:", total("apple"))
"""
files = {
    "shop/__init__.py": "",
    "shop/prices.py": "PRICES = {'apple': 0.5}",
    "shop/orders/__init__.py": "",
    "shop/orders/tax.py": "rate = 0.2",
    "shop/orders/create.py": create_source,
    "check.py": "from shop.orders.create import total\nprint('check:', total('apple'))",
}
make_project(files)
python_m("shop.orders.create")
python("check.py")
```

---

## Recap

- A package is a folder of modules with an `__init__.py`. Importing `shop.prices` runs `shop/__init__.py` first.
- Each imported module has `__name__` (its full dotted name) and `__package__` (its package).
- A relative import builds a full module name from `__package__`. It does not search the file's folder.
- `python path/to/file.py` runs a script with no package, so relative imports in it fail with "no known parent package". Use `python -m package.module` from the folder that contains the top package.
- PEP 8 recommends absolute imports. Explicit relative imports with dots are acceptable. `import sibling` inside a package is a Python 2 implicit relative import and fails in Python 3.
- `python -m package` runs `package/__main__.py`.
- Add `__init__.py` to every folder of your own packages. Keep `__init__.py` small, so that it does not import submodules that import from it.
