# Design building blocks (entry-level)

Sources: https://github.com/donnemartin/system-design-primer · https://12factor.net/

| Block | Use it when | Watch out for |
|---|---|---|
| Database index | A query filters or sorts on a column often | Slower writes, more storage |
| Cache (in-memory/Redis) | The same read happens far more than writes | Stale data, invalidation, memory growth |
| Queue (background jobs) | Work can happen after the response (emails, thumbnails) | Retries, duplicate processing → make jobs idempotent |
| Read replica | Reads overwhelm one database | Replication lag |
| Load balancer + stateless app servers | One server can't keep up | Sessions must live outside the server |
| Rate limiter | Protecting an API from abuse | Fair keys (per user/IP), clear 429 responses |
| Idempotency key | Clients may retry a payment or order | Store key → result for a window |

**Twelve-Factor highlights:** config in environment variables, stateless processes, logs as event streams, dev/prod parity.

**Back-of-envelope:** 1 million requests/day ≈ 12 requests/second average; plan for peaks of 5-10×.
