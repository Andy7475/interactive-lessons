// Web Worker (module type) that runs Python with Pyodide.
// The page can stop this worker if code runs for too long, then start a new one.

const PYODIDE_VERSION = "314.0.8";
// The "pyodide" query parameter can point to another copy of Pyodide, for example for offline tests.
const PYODIDE_URL =
  new URL(self.location.href).searchParams.get("pyodide") || `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;



let pyodide = null;
let runCell = null;

async function init({ packages, files }) {
  const { loadPyodide } = await import(PYODIDE_URL + "pyodide.mjs");
  pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
  if (packages.length) await pyodide.loadPackage(packages, { messageCallback: () => {} });
  for (const f of files) {
    const resp = await fetch(f.url);
    if (!resp.ok) throw new Error(`Could not download ${f.url} (HTTP ${resp.status})`);
    const data = new Uint8Array(await resp.arrayBuffer());
    pyodide.FS.writeFile(f.name, data);
  }
  // py/tables.py goes in site-packages, so every lesson can import it and it is not in the working folder.
  const tables = await (await fetch(new URL("../py/tables.py", self.location.href))).text();
  pyodide.FS.writeFile(pyodide.runPython("import sysconfig; sysconfig.get_paths()['purelib']") + "/tables.py", tables);
  const harness = await (await fetch(new URL("../py/harness.py", self.location.href))).text();
  pyodide.runPython(harness);
  runCell = pyodide.globals.get("run_cell");
}

self.onmessage = async (event) => {
  const msg = event.data;
  try {
    if (msg.type === "init") {
      await init(msg);
      self.postMessage({ id: msg.id, ok: true });
    } else if (msg.type === "run") {
      const files = pyodide.toPy(msg.files || {});
      const proxy = runCell(msg.setup, msg.code, msg.tests || "", msg.mode, !!msg.report, files);
      files.destroy();
      const result = proxy.toJs({ dict_converter: Object.fromEntries });
      proxy.destroy();
      self.postMessage({ id: msg.id, ok: true, result });
    }
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
