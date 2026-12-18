"""Helper functions for the Python imports lessons.

A web page cannot start a new Python process or open a terminal. These
functions imitate terminal commands such as `python app/main.py` inside the
Python process that is already running:

1. They set the current working directory, sys.path and sys.argv to the
   values that the real command gives a new Python process.
2. They remove the project's modules from sys.modules, so that each run starts
   with no project module imported, as a new process does.
3. They run the code and print what the terminal would show.
4. They put sys.path, the working directory and sys.modules back.

Every project is created in the folder /tmp/myproject.
"""
import contextlib
import io
import os
import runpy
import shutil
import sys
import textwrap
import traceback
import types
from pathlib import Path

ROOT = Path("/tmp/myproject")
# The folder that holds the `pytest` command in a virtual environment.
# It contains no Python modules.
BIN = "/tmp/venv/bin"

# Modules that a new Python process has already imported before your code runs,
# and modules that these helpers need. A project file with one of these names
# does not replace the module, so the helpers do not hide them.
_KEEP = set(sys.builtin_module_names) | {
    "os", "io", "abc", "codecs", "encodings", "site", "stat", "posixpath",
    "genericpath", "types", "runpy", "importlib", "traceback", "contextlib",
    "pathlib", "shutil", "textwrap", "linecache", "re", "functools",
    "collections", "keyword", "operator", "reprlib", "enum", "warnings",
}


def _base_path():
    # The standard library and site-packages folders: the entries of sys.path
    # that do not depend on the command or the working directory.
    return [p for p in sys.path
            if p and ("python3" in p or "site-packages" in p or "dist-packages" in p)
            and not p.startswith(str(ROOT))]


def make_project(files):
    """Create the files in a new, empty /tmp/myproject folder and return its Path.

    `files` is a dictionary: {"relative/path.py": "file text", ...}.
    """
    _forget_project_modules()
    if ROOT.exists():
        shutil.rmtree(ROOT)
    ROOT.mkdir(parents=True)
    for name, text in files.items():
        path = ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(textwrap.dedent(text).lstrip("\n"))
    return ROOT


def show_tree(root=ROOT):
    """Print the folders and files of the project."""
    root = Path(root)
    print(root.name + "/")
    def walk(folder, indent):
        for p in sorted(folder.iterdir(), key=lambda p: (p.is_file(), p.name)):
            if p.name == "__pycache__":
                continue
            print(indent + p.name + ("/" if p.is_dir() else ""))
            if p.is_dir():
                walk(p, indent + "    ")
    walk(root, "    ")


def _inside_root(module):
    files = [getattr(module, "__file__", None)]
    try:
        files += list(getattr(module, "__path__", None) or [])
    except Exception:
        # A namespace package whose parent was already removed.
        return True
    return any(f and str(f).startswith(str(ROOT)) for f in files)


def _forget_project_modules():
    for name, module in list(sys.modules.items()):
        if module is not None and _inside_root(module):
            del sys.modules[name]


class Result:
    """What a command printed, and the error it ended with (None if no error)."""

    def __init__(self, command, cwd, output, error, exit_code=None):
        self.command = command
        self.cwd = cwd
        self.output = output
        self.error = error
        self.exit_code = exit_code

    @property
    def ok(self):
        return self.error is None and self.exit_code in (None, 0)

    def __repr__(self):
        return f"Result(ok={self.ok}, error={self.error!r})"


@contextlib.contextmanager
def _new_process(cwd, path0, pythonpath, argv):
    saved = (sys.path[:], os.getcwd(), sys.argv[:], sys.meta_path[:])
    _forget_project_modules()
    # Hide modules whose names match a file or folder in the project, because
    # a new process has not imported them yet.
    names = {p.stem if p.suffix == ".py" else p.name for p in ROOT.rglob("*")}
    hidden = {n: m for n, m in sys.modules.items() if n.split(".")[0] in names - _KEEP}
    for n in hidden:
        del sys.modules[n]
    try:
        os.chdir(cwd)
        sys.path[:] = [path0] + [str((Path(cwd) / p).resolve()) for p in pythonpath] + _base_path()
        sys.argv[:] = argv
        yield
    finally:
        sys.path[:], cwd_before, sys.argv[:], sys.meta_path[:] = saved[0], saved[1], saved[2], saved[3]
        os.chdir(cwd_before)
        _forget_project_modules()
        for n in [n for n in sys.modules if n.split(".")[0] in names - _KEEP]:
            del sys.modules[n]
        sys.modules.update(hidden)


def _short(path):
    path = str(path)
    if path.startswith(str(ROOT)):
        return "myproject" + path[len(str(ROOT)):]
    return path


def _error_text(exc):
    tb = traceback.TracebackException.from_exception(exc)
    frames = [f for f in tb.stack if str(f.filename).startswith(str(ROOT))]
    lines = []
    if frames:
        lines.append("Traceback (most recent call last):")
        for f in frames:
            lines.append(f'  File "{_short(f.filename)}", line {f.lineno}, in {f.name}')
            if f.line:
                lines.append("    " + f.line.strip())
    lines.append("".join(tb.format_exception_only()).strip())
    return "\n".join(lines)


def _run(command, cwd, path0, pythonpath, argv, action):
    cwd = (ROOT / cwd).resolve()
    out = io.StringIO()
    error = None
    exit_code = None
    with _new_process(cwd, path0, pythonpath, argv):
        old_out, old_err = sys.stdout, sys.stderr
        sys.stdout = sys.stderr = out
        try:
            exit_code = action()
        except SystemExit as e:
            if e.code not in (None, 0):
                error = f"SystemExit: {e.code}"
        except Exception as e:
            error = type(e).__name__ + ": " + str(e)
            print(_error_text(e))
        finally:
            sys.stdout, sys.stderr = old_out, old_err
    env = f"PYTHONPATH={':'.join(pythonpath)} " if pythonpath else ""
    print(f"{_short(cwd)}$ {env}{command}")
    text = out.getvalue()
    if text:
        print(text.rstrip("\n"))
    print()
    return Result(command, _short(cwd), text, error, exit_code)


def _run_script(path):
    # The same steps as `python path`: a new module __main__ with __file__ set
    # and __package__ set to None, then run the file's code in it.
    module = types.ModuleType("__main__")
    module.__file__ = str(path)
    module.__package__ = None
    module.__spec__ = None
    code = compile(path.read_text(), str(path), "exec")
    saved = sys.modules.get("__main__")
    sys.modules["__main__"] = module
    try:
        exec(code, module.__dict__)
    finally:
        sys.modules["__main__"] = saved


def python(script, *args, cwd=".", pythonpath=()):
    """Imitate the command `python <script> <args>`, typed in the folder `cwd`.

    `cwd` is relative to the project folder. `script` is relative to `cwd`.
    `pythonpath` is a list of folders for PYTHONPATH, relative to `cwd`.
    sys.path[0] is the folder that contains the script.
    """
    script_path = (ROOT / cwd / script).resolve()
    command = "python " + " ".join([script, *args])
    return _run(command, cwd, str(script_path.parent), pythonpath, [script, *args],
                lambda: _run_script(script_path))


def python_m(module, cwd=".", pythonpath=()):
    """Imitate the command `python -m <module>`, typed in the folder `cwd`.

    sys.path[0] is the working directory.
    """
    cwd_path = str((ROOT / cwd).resolve())
    return _run(f"python -m {module}", cwd, cwd_path, pythonpath, [module],
                lambda: runpy.run_module(module, run_name="__main__", alter_sys=True) and None)


def pytest(*args, cwd=".", module=False, pythonpath=()):
    """Imitate the command `pytest <args>` (or `python -m pytest <args>` if module=True).

    With `pytest`, sys.path[0] is the folder that holds the pytest command.
    With `python -m pytest`, sys.path[0] is the working directory.
    """
    import pytest as _pytest
    cwd_path = str((ROOT / cwd).resolve())
    path0 = cwd_path if module else BIN
    command = ("python -m pytest" if module else "pytest") + "".join(" " + a for a in args)
    quiet = [] if any(a.startswith("-v") for a in args) else ["-q"]
    options = [*quiet, "-p", "no:cacheprovider", "-p", "no:faulthandler", "--capture=sys",
               "--color=no", "-o", "console_output_style=classic"]
    return _run(command, cwd, path0, pythonpath, ["pytest", *args],
                lambda: int(_pytest.main([*options, *args])))
