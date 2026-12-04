---
name: netlify-python-build
description: What Netlify can run and this repo's three-step build. Use for netlify.toml, requirements.txt and failed deploys.
---

# Netlify Python build

- Netlify Functions run **JavaScript/TypeScript or Go**, not Python. Python runs **only during the build** (Ubuntu 24.04 image; version from `PYTHON_VERSION`, here 3.12). Netlify installs the root `requirements.txt` automatically before the build command.
- Build command: `python nlp/build_nlp.py && node web/scripts/build.mjs && python web/scripts/fetch_pyodide.py`; publish `web/dist`; functions `web/netlify/functions` (the Claude API calls).
- `build.mjs` refuses to build on Netlify if the NLP outputs are missing, so a broken Python step never ships a half app.
- CI (`.github/workflows/nlp-check.yml`) runs the same steps plus the tests and pushes the log to the `ci-results` branch.
- Debugging a failed deploy: open the deploy log, find the FIRST error line and the step it belongs to, reproduce that step in CI.
