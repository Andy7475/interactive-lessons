# Glossary

## absolute import
An import that gives the full dotted name of the module, for example `from shop.prices import PRICES`.

## absolute path
A file path that starts at the root of the file system, for example `/tmp/myproject/data`. It means the same file from every working folder.

## circular import
Two modules that import each other, directly or through other modules.

## `conftest.py`
A file that pytest loads before it collects tests. It holds fixtures and settings for the tests in its folder and its subfolders.

## `cron`
A program on Linux and macOS that starts commands at set times. The list of commands is called the crontab.

## editable install
Also: editable mode, `pip install -e .`
A way to install a project that does not copy its code. Python imports the code from the project folder, so an edit to a file is used the next time that Python starts.

## environment variable
A named text value that a process receives from the program that starts it. An example is `PYTHONPATH`.

## `__file__`
A variable that Python sets in a module that it loads from a file. It holds the path of that file.

## fixture
A function marked with `@pytest.fixture` that prepares a value for tests. A test asks for the value by using the fixture's name as an argument.

## flat layout
A project layout in which the package folder is directly in the project root.

## import mode
Also: `importlib` mode, `prepend` mode
A pytest setting for how pytest imports test files. The modes differ in whether pytest changes `sys.path`.

## `__init__.py`
A file that marks a folder as a regular package. It can be empty, or it can contain code.

## kernel
The Python process that runs the cells of a Jupyter notebook. It continues to run between cells, so a cell can use the variables of an earlier cell.

## `__main__.py`
The file in a package that `python -m package` runs.

## module
An object that Python creates when it imports a file. It holds the names that the file defines, such as functions and variables. Most modules come from one `.py` file.

## `__name__`
A variable that Python sets in every module. It is the module's full name, or `"__main__"` in the file that was started as the program.

## namespace package
A package with no `__init__.py`. Several folders in different places can add modules to the same namespace package.

## package
A folder of modules that Python imports with dotted names, such as `shop.prices`. The word also means a project that `pip` can install.

## `__package__`
A variable that Python sets in a module. It is the name of the package that contains the module. Relative imports use it.

## partially initialized module
A module whose file has started to run but has not finished. Names that are defined later in the file do not exist yet.

## process
One running program. Each process has its own memory and its own working folder. When you run `python` twice, you start two processes.

## project root
The top folder of a project. It usually contains `pyproject.toml` and the `tests` folder.

## `pyproject.toml`
The file in the project root that describes a Python project. It holds the build settings, and the settings of tools such as pytest.

## `PYTHONPATH`
An environment variable that holds a list of folders. Python adds these folders to `sys.path` when it starts.

## relative import
An import that starts with dots, for example `from .tax import rate`. The dots mean a position relative to the module's own package.

## relative path
Also: relative file path
A file path that does not start at the root of the file system, for example `data/prices.csv`. Python finds the file by starting from the working folder.

## script
A Python file that is started directly, for example with `python report.py`.

## `site-packages`
The folder in which `pip` installs packages.

## src layout
A project layout in which the package folder is inside a folder named `src`.

## standard library
The modules that are installed together with Python, such as `random` and `email`.

## `sys.modules`
A dictionary of the modules that the current process has already imported. The keys are the module names.

## `sys.path`
The list of folders that Python searches, in order, when it imports a module.

## top-level code
Code in a module that is not inside a function or a class.

## working folder
The folder that a process uses as the start of relative file paths. In a terminal it is the folder in which you type the command. Other names are working directory and `cwd`.
