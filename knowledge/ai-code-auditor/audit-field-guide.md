# Audit field guide

Sources: https://arxiv.org/abs/2406.10279 (package hallucinations, USENIX Security 2025) · https://arxiv.org/abs/2310.02059 (security weaknesses in Copilot-generated code, ACM TOSEM 2025) · https://www.theregister.com/2025/04/12/ai_code_suggestions_sabotage_supply_chain/

## Verify an API in under a minute
- Python: `python -c "import pkg; help(pkg.thing)"`, or the library's official API reference for your installed version (`pip show pkg`).
- Does the package exist and is it the real one? Check PyPI/npm page, download history, repository link, and maintainer; a brand-new package with a plausible name is a red flag (slopsquatting).
- JavaScript: MDN for built-ins; the package's README on npm for libraries.

## Common hallucinations seen in Python/JS code
- Methods that exist in a *different* library (`df.drop_nulls()` is Polars, pandas uses `dropna()`).
- Convenience methods that sound right but don't exist (`requests.get_json`, `str.removeall`, `Array.prototype.last()`).
- Parameters that don't exist on a real function (`json.loads(s, strict_keys=True)`).
- Packages that don't exist (`fastcsv-parser`, `flask-auth-easy`).

## Prompt smells
- "Make it clean / robust / production-ready" with no definition.
- No example input/output.
- Several features in one sentence.
- No mention of error behaviour or library limits.
