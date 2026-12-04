# 04 · QA and testing

## Test design techniques

| Technique | Idea | Example for `discount(age)` |
|---|---|---|
| **Equivalence partitioning** | Split inputs into groups the code should treat the same; test one from each | child, adult, senior, invalid |
| **Boundary value analysis** | Bugs cluster at the edges; test just below, on, and just above each boundary | 12, 13, 64, 65 |
| **Error / invalid input** | What happens with wrong types, empty, `None`, negative, huge? | -1, `None`, "abc", 10**9 |
| **State and sequence** | Order of operations matters | withdraw before deposit, double submit |
| **Property-based testing** | State a rule that holds for all inputs and let a tool (Hypothesis) search for counterexamples | `sorted(sorted(x)) == sorted(x)` |
| **Regression test** | Every fixed bug gets a test that would have caught it | the reproduction from debugging |

## The test pyramid

Many fast unit tests at the bottom, fewer integration tests in the middle, very few slow end-to-end tests on top (Fowler, "The Practical Test Pyramid"). Unit tests should be fast, isolated and deterministic; flaky tests are worse than no tests because people learn to ignore them.

## What makes a good test

- **Arrange, Act, Assert** – set up, call once, check the result.
- **One behaviour per test**, named for that behaviour: `test_rejects_negative_quantity`.
- **Deterministic** – no real clock, network or randomness without control (inject them or use fixtures).
- **Checks outcomes, not internals** – tests survive refactoring.
- **Would fail if the code broke.** A test that can't fail is decoration.

## Tooling the coaches can mention

- **pytest**: plain `assert`, `@pytest.mark.parametrize` for tables of cases, fixtures for setup, `pytest.raises` for expected errors.
- **unittest**: the standard library framework (`TestCase`, `assertEqual`, `assertRaises`).
- **Hypothesis**: property-based testing for Python.
- **Rust**: `#[test]` functions, `assert_eq!`, `#[should_panic]`, `cargo test`; unit tests live next to the code in a `tests` module.
- **JavaScript**: Node's built-in `node:test` runner and `node:assert`.

## What a strong QA answer contains (for the daily challenge)

- A test list grouped by technique (happy path, boundaries, invalid input, state).
- Each case: input, expected result, and *why* it's worth testing.
- At least one case that would catch the planted bug or ambiguity in the spec.
- Questions back to the "product owner" where the spec is ambiguous, instead of guessing silently.
- Optional: one or two tests written in pytest style.
