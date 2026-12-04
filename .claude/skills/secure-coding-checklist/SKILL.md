---
name: secure-coding-checklist
description: OWASP-based habits every change should pass. Use whenever code handles input, data stores, files, auth, secrets or logs.
---

# Secure coding checklist

Source: `docs/07-security-basics.md`.

Follow untrusted data from entry to use and check:

- Queries are parameterised (no string-built SQL).
- Input validated at the boundary (allow-lists, types, lengths).
- Authorization checked on the server for every action.
- Secrets only in environment variables, never in code, front-end bundles or logs.
- Output escaped (no `innerHTML` with user text).
- File paths resolved and kept inside the base directory.
- Errors fail closed.
- Passwords hashed with bcrypt/argon2, never MD5/SHA1.

Name the exact attacker input that would exploit an issue; that makes the risk concrete.
