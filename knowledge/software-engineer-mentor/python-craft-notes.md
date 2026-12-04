# Python craft notes

Sources: https://peps.python.org/pep-0008/ · https://docs.python.org/3/tutorial/errors.html · https://docs.python.org/3/library/collections.html · https://wiki.python.org/moin/TimeComplexity

- **PEP 8 naming:** `snake_case` functions and variables, `CapWords` classes, `UPPER_CASE` constants.
- **Errors:** raise specific built-ins (`ValueError`, `KeyError`, `TypeError`) or your own subclass of `Exception`; catch the narrowest type; `raise ... from err` keeps the cause.
- **Data structures:** `dict`/`set` lookups are O(1) average; `list.pop(0)` and `x in list` are O(n); use `collections.deque` for queues, `Counter` for counting, `defaultdict` for grouping, `heapq` for top-k.
- **Iteration:** `enumerate` instead of `range(len(x))`; `zip` to walk two sequences; comprehensions for simple transforms.
- **Don't mutate inputs** unless the function's name says so (`sort` vs `sorted`).
- **Type hints** (`def total(items: list[Item]) -> Decimal:`) document intent and let tools like mypy catch mistakes.
- **Money:** use `decimal.Decimal`, never float.
