---
name: pyodide-runtime
description: Running NLTK in the browser with self-hosted Pyodide. Use for the writing check's browser path.
---

# Pyodide runtime

- `web/scripts/fetch_pyodide.py` (Netlify build step 3) downloads the pinned Pyodide npm tarball (sha512-checked) and the NLTK wheel (sha256-checked) into `web/dist/pyodide/v<version>/` + `manifest.json`. No CDN at runtime.
- `web/src/nltk-worker.mjs` is a **module** Web Worker: `loadPyodide({ indexURL })`, then `setupNltk()` from `pyodide-setup.mjs`.
- `setupNltk`: `unpackArchive(wheel, "wheel", { extractDir: site-packages })`; writes the `regex` shim (NLTK 3.10 needs `regex`, which has no Emscripten wheel) and the NLTK data files into the Pyodide FS; patches `os.geteuid` and makes `/nltk_data` 0755/0644 because NLTK 3.10 refuses world-writable data dirs.
- Text is passed as data to a Python function (`analyze_json(text, track)`), never spliced into Python source.
- Proof: `node web/scripts/test-pyodide.mjs` boots the same code in Node and checks parity with the build.
- Adapted from the course reference app (fenago/NLPFinal).
