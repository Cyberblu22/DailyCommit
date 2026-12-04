# Pyodide reference notes

Sources: https://pyodide.org/en/stable/usage/api/js-api.html · https://pyodide.org/en/stable/usage/loading-packages.html · https://pyodide.org/en/stable/usage/packages-in-pyodide.html · https://pyodide.org/en/stable/usage/webworker.html · reference implementation: https://github.com/fenago/NLPFinal

- Pyodide is CPython compiled to WebAssembly. `loadPyodide({ indexURL })` loads the runtime from a directory (we self-host a pinned version, 314.0.8, in `/pyodide/v314.0.8/`).
- `pyodide.runPython(code)` runs code and returns the last expression (Python functions come back as callable proxies).
- `pyodide.unpackArchive(bytes, "wheel", { extractDir })` installs a pure-Python wheel without micropip.
- `pyodide.FS` is an in-memory filesystem: `mkdirTree`, `writeFile`. We write NLTK data, the `regex` shim and `writing_analyzer.py` into it.
- `loadPackage()` / `micropip.install()` are the usual install paths; we avoid them so nothing comes from a CDN at runtime.
- Pyodide's package list includes nltk, but NLTK 3.10 needs `regex`, which has no Emscripten wheel on PyPI: the same-origin shim maps NLTK's use of `regex` onto `re`.
- Run Pyodide in a **Web Worker** so loading (~13 MB first time) and analysis never freeze the page. Recent Pyodide ships `pyodide.asm.mjs`, so the worker must be a module worker.
- spaCy has no Pyodide build (compiled dependencies), which is why spaCy runs only at build time.
