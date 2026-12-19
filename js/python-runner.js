// Starts the Python worker and sends code to it.
// If a run takes longer than the time limit, the worker is stopped and a new one is started.

class PythonRunner {
  constructor({ packages, files, timeLimitMs = 10000, onStatus = () => {} }) {
    this.packages = packages;
    this.files = files;
    this.timeLimitMs = timeLimitMs;
    this.onStatus = onStatus;
    this.nextId = 1;
    this.pending = new Map();
    this.start();
  }

  start() {
    this.onStatus("loading");
    const pyodideUrl = new URLSearchParams(location.search).get("pyodide");
    this.worker = new Worker("js/py-worker.js" + (pyodideUrl ? "?pyodide=" + encodeURIComponent(pyodideUrl) : ""), {
      type: "module",
    });
    this.worker.onmessage = (e) => {
      const p = this.pending.get(e.data.id);
      if (!p) return;
      this.pending.delete(e.data.id);
      clearTimeout(p.timer);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error));
    };
    this.worker.onerror = (e) => {
      e.preventDefault();
      this.onStatus("error", e.message || "The Python worker failed.");
      for (const p of this.pending.values()) p.reject(new Error(e.message || "The Python worker failed."));
      this.pending.clear();
    };
    this.ready = this.send({ type: "init", packages: this.packages, files: this.files }, 0)
      .then(() => this.onStatus("ready"))
      .catch((err) => {
        this.onStatus("error", err.message);
        throw err;
      });
  }

  send(msg, timeLimitMs) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const entry = { resolve, reject, timer: null };
      if (timeLimitMs > 0) {
        entry.timer = setTimeout(() => {
          this.pending.delete(id);
          this.worker.terminate();
          for (const p of this.pending.values()) p.reject(new Error("restarted"));
          this.pending.clear();
          this.start();
          resolve({
            stdout: "",
            error: `Your code ran for more than ${timeLimitMs / 1000} seconds, so it was stopped. Check for a loop that does not end.`,
            tests: [],
          });
        }, timeLimitMs);
      }
      this.pending.set(id, entry);
      this.worker.postMessage({ ...msg, id });
    });
  }

  // files is { name: text }: the editable files of the step, written to the working folder for this run.
  async run({ setup, code, tests, mode, report, files }) {
    await this.ready;
    return this.send({ type: "run", setup, code, tests, mode, report: !!report, files: files || {} }, this.timeLimitMs);
  }
}

window.PythonRunner = PythonRunner;
