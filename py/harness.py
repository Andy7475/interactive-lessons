# Runs learner code and the hidden tests for one exercise.
# Used by js/py-worker.js in the browser and by tools/check-lessons.mjs.
import sys, io, os, traceback, linecache

def _register(name, source):
    linecache.cache[name] = (len(source), None, source.splitlines(True), name)

def _format_user_error(exc, filename):
    # Keep only the frames from the learner's code, so the message is short.
    tb = traceback.TracebackException.from_exception(exc)
    frames = [f for f in tb.stack if f.filename == filename]
    lines = []
    if frames:
        lines.append("Traceback (most recent call last):\n")
        lines.extend(traceback.StackSummary.from_list(frames).format())
    lines.extend(tb.format_exception_only())
    return "".join(lines).rstrip()

class _StepFiles:
    """Writes the files of a step to the working folder for one run, then puts back what was there before.

    So a file from one step is not left behind for a later step.
    """

    def __init__(self, files):
        self.files = dict(files or {})
        self.saved = {}

    def __enter__(self):
        for name, text in self.files.items():
            path = os.path.abspath(name)
            self.saved[path] = open(path, "rb").read() if os.path.isfile(path) else None
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
        return self

    def __exit__(self, *exc):
        for path, data in self.saved.items():
            try:
                if data is None:
                    os.remove(path)
                else:
                    with open(path, "wb") as f:
                        f.write(data)
            except OSError:
                pass
        return False


def run_cell(setup, code, tests, mode, report=False, files=None):
    # report=True runs every test, for capstone exercises. Otherwise the run stops at the first failing test.
    # files is {name: text}: the editable files of the step, written to the working folder during the run.
    if hasattr(files, "to_py"):
        files = files.to_py()
    with _StepFiles(files):
        return _run_cell(setup, code, tests, mode, report)


def _run_cell(setup, code, tests, mode, report):
    out = io.StringIO()
    ns = {"__name__": "__main__"}
    result = {"stdout": "", "error": None, "tests": []}
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    try:
        if setup.strip():
            _register("<setup>", setup)
            try:
                exec(compile(setup, "<setup>", "exec"), ns)
            except Exception:
                result["error"] = "The lesson setup code failed. This is a problem in the lesson, not in your code.\n" + traceback.format_exc()
                return result
        _register("<your code>", code)
        try:
            exec(compile(code, "<your code>", "exec"), ns)
        except SyntaxError as e:
            result["error"] = "".join(traceback.format_exception_only(e)).rstrip()
            return result
        except Exception as e:
            result["error"] = _format_user_error(e, "<your code>")
            return result
        if mode != "check":
            return result
        _register("<tests>", tests)
        before = set(ns)
        exec(compile(tests, "<tests>", "exec"), ns)
        test_fns = [v for k, v in ns.items()
                    if k.startswith("test_") and callable(v)
                    and getattr(getattr(v, "__code__", None), "co_filename", "") == "<tests>"]
        for fn in test_fns:
            name = (fn.__doc__ or fn.__name__).strip()
            entry = {"name": name, "passed": False, "message": ""}
            try:
                fn()
                entry["passed"] = True
            except AssertionError as e:
                entry["message"] = str(e) or "This check failed."
            except Exception as e:
                entry["message"] = _format_user_error(e, "<your code>") or (type(e).__name__ + ": " + str(e))
            result["tests"].append(entry)
            if not entry["passed"] and not report:
                break  # Show only the first failing test.
        return result
    finally:
        sys.stdout, sys.stderr = old_out, old_err
        result["stdout"] = out.getvalue()
