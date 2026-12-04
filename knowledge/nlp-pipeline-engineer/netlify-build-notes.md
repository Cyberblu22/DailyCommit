# Netlify build notes

Sources: https://docs.netlify.com/build/configure-builds/available-software-at-build-time/ · https://docs.netlify.com/build/configure-builds/file-based-configuration/ · https://docs.netlify.com/build/functions/api/ · https://answers.netlify.com/t/not-able-to-deploy-python-script-on-netlify-functions/89550

- Build image: Ubuntu 24.04 with Node.js, Python and more. Python version via `PYTHON_VERSION` (we pin 3.12), `runtime.txt` or `Pipfile`.
- A `requirements.txt` in the repository root is installed automatically before the build command (this is how spaCy, NLTK and the en_core_web_sm wheel get installed).
- Netlify Functions support JavaScript/TypeScript and Go, **not Python**, so Python cannot run per request. Everything Python produces must be written to files during the build.
- Synchronous and streaming functions have a time limit (documented as 60 s; some accounts report 30 s), which is why Claude answers stream and stay short.
- `netlify.toml` `[build]` sets `command` and `publish`; `[functions] directory` sets where functions live; `[build.environment]` sets env vars for the build; `[[headers]]` sets response headers (we set `application/wasm` for Pyodide).

## Measured in CI (GitHub Actions, ubuntu-latest, December 2026)
- pip install of nltk 3.10.4 + spacy 3.8.18 + en_core_web_sm 3.8.0 succeeded on Python 3.12.
- `nlp/build_nlp.py` over 30 challenges + 28 docs/notes ran in about 5 s.
- Pyodide bundle: 7 files, 15.25 MB (largest: pyodide.asm.wasm 9.6 MB, under Netlify's 10 MB guidance).
