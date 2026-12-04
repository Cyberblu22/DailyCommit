# Debugger and tooling cheat sheet

## Python pdb (https://docs.python.org/3/library/pdb.html)
- Start: put `breakpoint()` on a line (Python 3.7+), or run `python -m pdb script.py`.
- `l` list source · `n` next line · `s` step into · `c` continue · `r` return from function
- `p expr` print · `pp expr` pretty-print · `w` where (stack) · `u` / `d` up/down the stack
- `b file:line` set breakpoint · `b func, condition` conditional breakpoint · `q` quit
- Post-mortem after a crash: `python -m pdb -c continue script.py` drops you at the exception.

## Python logging (https://docs.python.org/3/howto/logging.html)
- `logging.basicConfig(level=logging.DEBUG, format="%(asctime)s %(levelname)s %(name)s: %(message)s")`
- `log = logging.getLogger(__name__)`; then `log.debug("x=%s", x)` (lazy formatting).
- Levels: DEBUG < INFO < WARNING < ERROR < CRITICAL. `log.exception(...)` inside `except` adds the traceback.

## git bisect (https://git-scm.com/docs/git-bisect)
- `git bisect start` → `git bisect bad` (current) → `git bisect good <commit>` → test each checkout → `good`/`bad` → `git bisect reset`.
- Automate: `git bisect run pytest tests/test_bug.py` (exit 0 = good, 1-127 except 125 = bad, 125 = skip).

## Rust (https://doc.rust-lang.org/std/macro.dbg.html)
- `dbg!(expr)` prints file, line, expression and value to stderr and returns the value.
- `RUST_BACKTRACE=1 cargo run` for a backtrace on panic.

## JavaScript
- `debugger;` statement pauses in browser DevTools / `node --inspect`.
- `console.table(arr)` for arrays of objects; unhandled promise rejections crash Node by default.
