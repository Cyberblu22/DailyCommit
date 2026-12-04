# OWASP notes

Sources: https://owasp.org/Top10/ · https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html · https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html

- **The Top 10** is OWASP's awareness list of the most critical web application security risks; categories include broken access control, cryptographic failures, injection, insecure design, security misconfiguration, vulnerable components, authentication failures, integrity failures, logging/monitoring failures and SSRF.
- **SQL injection, primary defence:** prepared statements with parameterised queries. Python DB-API: `cur.execute("SELECT * FROM users WHERE name = %s", (name,))` (placeholder style depends on driver; sqlite3 uses `?`). Escaping user input yourself is a last resort.
- **Input validation:** validate at the server, prefer allow-lists over deny-lists, check type, length, format and range; validation is not a substitute for output encoding or parameterisation.
- **Secrets:** never in source control or client bundles; environment variables or a secrets manager; rotate when leaked.
- **XSS:** set `textContent`, not `innerHTML`, for user-provided text.
