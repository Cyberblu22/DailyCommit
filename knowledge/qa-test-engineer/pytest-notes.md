# pytest and testing notes

Sources: https://docs.pytest.org/en/stable/how-to/parametrize.html · https://docs.pytest.org/en/stable/how-to/fixtures.html · https://docs.python.org/3/library/unittest.html · https://hypothesis.readthedocs.io/en/latest/ · https://doc.rust-lang.org/book/ch11-01-writing-tests.html · https://nodejs.org/api/test.html

## pytest
- Tests are functions named `test_*` in files named `test_*.py`; use plain `assert`.
- Table of cases: `@pytest.mark.parametrize("age,expected", [(12, "child"), (13, "teen")])`.
- Expected errors: `with pytest.raises(ValueError, match="negative"):`.
- Fixtures: `@pytest.fixture` functions injected by parameter name; `tmp_path` gives a temporary directory; `monkeypatch` replaces attributes/env vars.

## Hypothesis (property-based)
- `@given(st.lists(st.integers()))` generates inputs; Hypothesis shrinks failures to a minimal example.
- Good properties: round-trip (`decode(encode(x)) == x`), idempotence (`f(f(x)) == f(x)`), invariants (length preserved, output sorted).

## Rust
- `#[cfg(test)] mod tests { use super::*; #[test] fn it_works() { assert_eq!(add(2, 2), 4); } }`
- `#[should_panic(expected = "...")]` for panics; tests can return `Result<(), String>`; run with `cargo test`.

## Node
- `import test from 'node:test'; import assert from 'node:assert/strict';` then `node --test`.
