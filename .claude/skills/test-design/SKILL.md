---
name: test-design
description: Design test cases from a spec: partitions, boundaries, invalid input, state, properties. Use for QA and for regression tests.
---

# Test design

Source: `docs/04-qa-and-testing.md`.

1. List the inputs and outputs from the spec.
2. **Partition** inputs into groups treated the same; one case each.
3. **Boundaries:** below, on, above every edge.
4. **Invalid input:** wrong type, empty, None/null, negative, huge, malformed.
5. **State and sequence:** repeated calls, order of operations, double submit.
6. **Property:** one rule that holds for all inputs (idempotence, round-trip, ordering).
7. Mark which spec lines are **ambiguous** and write the question for the product owner.

Good tests: Arrange-Act-Assert, one behaviour each, named for the behaviour, deterministic, would fail if the code broke.

Syntax reminders you may give: `@pytest.mark.parametrize("x,expected", [...])`, `with pytest.raises(ValueError):`, Rust `#[test]` with `assert_eq!`, Node `import test from 'node:test'`.
