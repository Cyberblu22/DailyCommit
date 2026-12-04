# 02 · Debugging

## A repeatable method (scientific debugging)

1. **Reproduce.** Get the smallest input that shows the bug every time. No reproduction, no fix.
2. **Describe the gap.** "Expected X, got Y, for input Z." Write it down.
3. **Form one hypothesis.** "The loop stops one item early." A hypothesis must make a prediction you can check.
4. **Test it cheaply.** Print/log a value, set a breakpoint, add an assertion, or write a failing test.
5. **Narrow the search.** Halve the code or the history: comment out half, or use `git bisect` to find the commit that introduced it.
6. **Fix the cause, not the symptom.** A fix that only handles the one failing input is a patch, not a fix.
7. **Prove it.** Turn the reproduction into a regression test that failed before and passes now.
8. **Explain it.** One sentence: what was wrong and why. If you can't explain it, you may have fixed it by accident.

Julia Evans' "debugging manifesto" adds the mindset: inspect before you fix, assume the bug has a real cause even when it looks random, check your own code first, and build tools that show what the program is actually doing.

## Tools to name in hints

| Tool | Use it for |
|---|---|
| `print` / `logging` | Seeing values over time; `logging` keeps levels and timestamps |
| `breakpoint()` / `pdb` | Stopping at a line and inspecting state (`p`, `n`, `s`, `c`, `w`) |
| `assert` | Turning an assumption into a check that fails loudly |
| A failing unit test | A reproduction you can run in one second, forever |
| `git bisect` | Binary search through history for the commit that broke it |
| Rubber-duck explanation | Explaining the code line by line out loud often reveals the wrong assumption |
| `dbg!` (Rust) | Prints file, line, expression and value, and returns the value |

## Bug families the daily challenges draw from

- **Off-by-one / boundaries:** `range(len(x) - 1)`, `<` vs `<=`, empty input, last element.
- **Mutable shared state:** Python mutable default arguments, aliasing (`a = b` on a list), modifying a list while iterating it.
- **Types and conversions:** integer vs float division, string vs int comparison, `None` returned where a value was expected.
- **Scope and closures:** late binding in loops (lambdas capturing the loop variable).
- **Async and concurrency:** forgotten `await`, race conditions on shared counters, unhandled promise rejection.
- **Error handling:** bare `except:` swallowing the real error, errors caught too far from where they happen.
- **Time and dates:** naive vs aware datetimes, time zones, daylight saving.
- **Equality and identity:** `is` vs `==`, floating-point comparison.

## What a strong debugging answer contains

1. The root cause in one sentence.
2. Where it is (line or function).
3. The input that triggers it.
4. The fix, explained.
5. How you would prove it (the regression test).
