# 07 · Security basics every change should pass

The OWASP Top 10 is the standard list of the most critical web application security risks. A junior engineer doesn't need to memorise it, but should check these habits in every change they write or review:

| Habit | What to look for | Typical fix |
|---|---|---|
| **Never build queries with string formatting** | `f"SELECT ... WHERE name = '{name}'"` | Parameterised queries / ORM placeholders (OWASP SQL Injection Prevention Cheat Sheet) |
| **Validate input at the boundary** | Trusting request bodies, query strings, file names | Allow-lists, types, length limits (OWASP Input Validation Cheat Sheet) |
| **Check authorization on every request** | "The button is hidden, so users can't do it" | Check ownership/role on the server for each action |
| **Keep secrets out of code and the browser** | API keys in source, in front-end bundles, or in logs | Environment variables read server-side only |
| **Don't log sensitive data** | Passwords, tokens, full card numbers in logs | Redact; log IDs, not secrets |
| **Escape output** | Inserting user text into HTML with `innerHTML` | Use text nodes / templating that escapes |
| **Safe file paths** | `open(base + user_path)` | Resolve and check the path stays inside the base directory |
| **Fail closed** | Errors that skip the permission check | Deny by default |
| **Use vetted crypto and hashing** | Home-made crypto, MD5/SHA1 for passwords | Use the platform's password hashing (bcrypt/argon2) |
| **Keep dependencies updated** | Old packages with known CVEs | Dependabot / `pip-audit` / `npm audit` |

## How this shows up in DailyCommit

- About one Review challenge in four hides a security issue. Finding it is "blocking".
- The web app itself follows these rules: the Anthropic API key lives only in a Netlify environment variable and is read only by the Netlify Function; answer keys stay on the server; all model output is rendered as escaped text.
