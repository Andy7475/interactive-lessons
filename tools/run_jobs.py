"""Runs exercise jobs with py/harness.py. Called by tools/check-lessons.mjs.

Reads a JSON list of jobs from stdin and writes a JSON list of results to stdout.
Each job has: lessonFiles, setup, code, tests, mode, and optionally report and files.
Each job runs in a new temporary folder that contains only the lesson files, as in the browser.
"""
import json, os, shutil, signal, sys, tempfile

here = os.path.dirname(os.path.abspath(__file__))
sys.path.append(os.path.join(here, "..", "py"))  # tables.py, as in the browser
ns = {}
exec(open(os.path.join(here, "..", "py", "harness.py")).read(), ns)
run_cell = ns["run_cell"]

jobs = json.load(sys.stdin)
results = []
for job in jobs:
    work = tempfile.mkdtemp(prefix="lesson-")
    for path in job.get("lessonFiles", []):
        shutil.copy(path, work)
    os.chdir(work)

    def timeout(signum, frame):
        raise TimeoutError("The code ran for more than 10 seconds.")

    signal.signal(signal.SIGALRM, timeout)
    signal.alarm(10)
    try:
        results.append(run_cell(job["setup"], job["code"], job.get("tests", ""), job["mode"],
                                job.get("report", False), job.get("files")))
    finally:
        signal.alarm(0)
        os.chdir(here)
        shutil.rmtree(work, ignore_errors=True)
json.dump(results, sys.stdout)
