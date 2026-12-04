// Shared Pyodide + NLTK setup for "Check my writing". Owner: pyodide-engineer.
// Adapted from fenago/NLPFinal (site/pyodide-setup.mjs), the course reference app.
// Used by nltk-worker.mjs (browser) and web/scripts/test-pyodide.mjs (Node), so the browser path is the tested path.
// Everything is read from the same origin: pyodide/manifest.json, pyodide/v<version>/,
// vendor-py/regex/, nltk_data/, py/writing_analyzer.py

export const NLTK_DATA_FILES = [
  "tokenizers/punkt_tab/english/abbrev_types.txt",
  "tokenizers/punkt_tab/english/collocations.tab",
  "tokenizers/punkt_tab/english/ortho_context.tab",
  "tokenizers/punkt_tab/english/sent_starters.txt",
  "corpora/stopwords/english",
  "sentiment/vader_lexicon.zip",
];
export const SHIM_FILES = ["regex/__init__.py"];
export const NLTK_DATA_DIR = "/nltk_data";

const dirname = (p) => p.slice(0, p.lastIndexOf("/"));

export async function readManifest(getBytes) {
  return JSON.parse(new TextDecoder().decode(await getBytes("pyodide/manifest.json")));
}

/** Install NLTK, the regex shim, the NLTK data and writing_analyzer.py into a loaded Pyodide. */
export async function setupNltk(pyodide, getBytes, manifest, progress = () => {}) {
  const sitePackages = pyodide.runPython("import sysconfig; sysconfig.get_paths()['purelib']");

  progress("nltk", "Installing NLTK");
  for (const wheel of manifest.wheels) {
    pyodide.unpackArchive(await getBytes(`pyodide/${wheel.path}`), "wheel", { extractDir: sitePackages });
  }
  for (const f of SHIM_FILES) {
    const target = `${sitePackages}/${f}`;
    pyodide.FS.mkdirTree(dirname(target));
    pyodide.FS.writeFile(target, await getBytes(`vendor-py/${f}`));
  }

  progress("data", "Loading NLTK data (Punkt tokenizer, stopwords, VADER lexicon)");
  await Promise.all(NLTK_DATA_FILES.map(async (f) => {
    const target = `${NLTK_DATA_DIR}/${f}`;
    pyodide.FS.mkdirTree(dirname(target));
    pyodide.FS.writeFile(target, await getBytes(`nltk_data/${f}`));
  }));
  pyodide.FS.writeFile(`${sitePackages}/writing_analyzer.py`, await getBytes("py/writing_analyzer.py"));

  progress("warmup", "Warming up");
  // NLTK 3.10 refuses data directories other accounts can write to and calls os.geteuid() and
  // os.getgroups(), which Emscripten lacks. Provide it and make /nltk_data private so the check passes as designed.
  pyodide.runPython(`
import importlib, os
if not hasattr(os, "geteuid"):
    os.geteuid = os.getuid
if not hasattr(os, "getgroups"):  # NLTK's is_writable() calls it; Emscripten lacks it (seen when running in Node)
    os.getgroups = lambda: []
for root, dirs, files in os.walk(${JSON.stringify(NLTK_DATA_DIR)}):
    os.chmod(root, 0o755)
    for f in files:
        os.chmod(os.path.join(root, f), 0o644)
importlib.invalidate_caches()
`);
  const analyze = pyodide.runPython(`
import writing_analyzer
writing_analyzer.configure(${JSON.stringify(NLTK_DATA_DIR)})
writing_analyzer.analyze("Warm-up sentence. It works because it runs.", "debug")
writing_analyzer.analyze_json
`);
  const versions = JSON.parse(pyodide.runPython(
    "import json, sys, nltk; json.dumps({'python': sys.version.split()[0], 'nltk': nltk.__version__})"));
  versions.pyodide = manifest.pyodide_version;
  // text and track are passed as data, never spliced into Python source
  return { analyze: (text, track) => analyze(String(text ?? ""), String(track || "debug")), versions };
}
