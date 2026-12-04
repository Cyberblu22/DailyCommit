# Bug families with tell-tale symptoms

| Family | Symptom | Question to ask the learner |
|---|---|---|
| Off-by-one | Last/first element missing or extra; IndexError on the edge | "Trace the smallest and the largest input. Which index does the loop touch last?" |
| Mutable default argument (Python) | State leaks between calls (https://docs.python.org/3/reference/compound_stmts.html#function-definitions: default values are evaluated once) | "Call it twice in a row. What's different the second time?" |
| Aliasing | Changing one variable changes another | "How many list objects exist here? Try `id()`." |
| Late-binding closures | All callbacks use the last loop value | "When is the variable inside the lambda looked up?" |
| Integer/float division | Off results by fractions | "What type does this expression produce?" |
| Missing await (JS/Python async) | `Promise {<pending>}` / coroutine never runs | "What does this call return before it's awaited?" |
| Swallowed exception | Function returns None silently | "What happens to the error in this except block?" |
| Naive datetimes | Wrong by hours near midnight or DST | "Which time zone is this datetime in?" |
| Floating point equality | `0.1 + 0.2 != 0.3` | "How is 0.1 stored in binary?" |
| `is` vs `==` | Works for small ints, fails for big ones | "Are you comparing values or identities?" |
