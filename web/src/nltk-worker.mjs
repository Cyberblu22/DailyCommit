// Module Web Worker that runs NLTK live in the browser with self-hosted Pyodide ("Check my writing").
// Owner: pyodide-engineer. Start with: new Worker("./nltk-worker.mjs", { type: "module" })
// spaCy is NOT available here (no WebAssembly build): spaCy runs only in the Netlify build.
//
//   page -> worker: { id, type: "analyze", text, track }
//   worker -> page: { type: "progress", stage, message } | { type: "ready", ms, versions } | { type: "init-error", error }
//                   { id, ok: true, data, ms } | { id, ok: false, error }
import { readManifest, setupNltk } from "./pyodide-setup.mjs";

const SITE_ROOT = new URL("./", import.meta.url);
const progress = (stage, message) => self.postMessage({ type: "progress", stage, message });

async function getBytes(path) {
  const res = await fetch(new URL(path, SITE_ROOT));
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

async function init() {
  const t0 = performance.now();
  progress("runtime", "Loading the Python runtime (Pyodide, about 13 MB the first time)");
  const manifest = await readManifest(getBytes);
  const indexURL = new URL(`pyodide/${manifest.base}`, SITE_ROOT).href;
  const { loadPyodide } = await import(`${indexURL}pyodide.mjs`);
  const pyodide = await loadPyodide({ indexURL });
  const api = await setupNltk(pyodide, getBytes, manifest, progress);
  self.postMessage({ type: "ready", ms: Math.round(performance.now() - t0), versions: api.versions });
  return api;
}

const ready = init().catch((err) => {
  self.postMessage({ type: "init-error", error: String(err?.message || err) });
  throw err;
});

self.onmessage = async (event) => {
  const { id, type, text, track } = event.data || {};
  if (type !== "analyze") return;
  try {
    const api = await ready;
    const t0 = performance.now();
    const data = JSON.parse(api.analyze(text, track));
    self.postMessage({ id, ok: true, data, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.message || err) });
  }
};
