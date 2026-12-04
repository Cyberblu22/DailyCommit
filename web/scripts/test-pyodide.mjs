// Headless proof that "Check my writing" works in Pyodide and matches the Netlify build (CPython) exactly.
// Owner: pyodide-engineer + nlp-evaluator. Needs a full build first:
//   python nlp/build_nlp.py && node web/scripts/build.mjs && python web/scripts/fetch_pyodide.py
//   node web/scripts/test-pyodide.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.on("uncaughtException", (e) => { console.error("PYODIDE TEST ERROR:", String(e?.message || e).slice(0, 3000)); console.error(String(e?.stack || "").split("\n").filter((l) => l.length < 400).slice(0, 25).join("\n")); process.exit(1); });
process.on("unhandledRejection", (e) => { console.error("PYODIDE TEST REJECTION:", String(e?.message || e).slice(0, 3000)); console.error(String(e?.stack || "").split("\n").filter((l) => l.length < 400).slice(0, 25).join("\n")); process.exit(1); });

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const { readManifest, setupNltk } = await import(pathToFileURL(path.join(DIST, "pyodide-setup.mjs")).href);
const getBytes = async (rel) => new Uint8Array(await readFile(path.join(DIST, rel)));
const manifest = await readManifest(getBytes);
const PYODIDE_DIR = path.join(DIST, "pyodide", manifest.base);
const { loadPyodide } = await import(pathToFileURL(path.join(PYODIDE_DIR, "pyodide.mjs")).href);

const t0 = performance.now();
const pyodide = await loadPyodide({ indexURL: PYODIDE_DIR });
const api = await setupNltk(pyodide, getBytes, manifest);
console.log(`pyodide ready in ${Math.round(performance.now() - t0)} ms`, api.versions);
assert.equal(pyodide.runPython("import regex; regex.__version__"), "0+shim");

const nlp = JSON.parse(await readFile(path.join(DIST, "data/nlp.json"), "utf8"));
const samples = JSON.parse(await readFile(path.join(DIST, "../../data/writing-samples.json"), "utf8"));
let mismatches = 0;
const results = {};
for (const s of samples) {
  const live = JSON.parse(api.analyze(s.text, s.track));
  results[s.id] = live;
  try { assert.deepEqual(live, nlp.samples[s.id]); }
  catch (e) { mismatches++; console.log(`MISMATCH ${s.id}: ${e.message.slice(0, 600)}`); }
}
const harsh = results["review-harsh"];
console.log("review-harsh tones:", harsh.units.map((u) => `${u.tone}(${u.compound})`).join(", "));
console.log("debug-hedgy hedges:", results["debug-hedgy"].hedges);
console.log(`parity: ${samples.length - mismatches}/${samples.length} samples identical in browser and build`);
assert.equal(mismatches, 0);
assert.ok(harsh.tones.harsh >= 1, "the harsh sample should be flagged");
console.log("PYODIDE OK");
