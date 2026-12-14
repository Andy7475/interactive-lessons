"""Runs exercise jobs with py/harness.py. Called by tools/check-lessons.mjs.

Reads a JSON list of jobs from stdin and writes a JSON list of results to stdout.
Each job has: dir, setup, code, tests, mode.
"""
import json, os, sys

here = os.path.dirname(os.path.abspath(__file__))
ns = {}
exec(open(os.path.join(here, "..", "py", "harness.py")).read(), ns)
run_cell = ns["run_cell"]

jobs = json.load(sys.stdin)
results = []
for job in jobs:
    os.chdir(job["dir"])
    results.append(run_cell(job["setup"], job["code"], job.get("tests", ""), job["mode"]))
json.dump(results, sys.stdout)
