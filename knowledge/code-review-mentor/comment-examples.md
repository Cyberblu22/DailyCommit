# Review comment examples (good vs weak)

| Weak | Strong |
|---|---|
| "This is wrong." | "blocking: `total` is computed before the discount is applied (line 14), so customers are charged full price. Move the discount above the total or compute total from discounted lines." |
| "Rename this." | "nit: `d` → `days_overdue` would make line 22 read like the business rule." |
| "Add tests." | "should: no test covers an empty cart; `calculate_total([])` currently raises IndexError. A parametrized test for [], one item and many items would pin this down." |
| "SQL injection!!" | "blocking: the query is built with an f-string from `request.args['name']`; input `' OR '1'='1` returns every user. Use a parameterised query (`cursor.execute(sql, (name,))`)." |
| (nothing) | "praise: extracting `parse_row` made this much easier to test." |
