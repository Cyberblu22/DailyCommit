# Rust notes for a Python developer

Sources: https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html · https://doc.rust-lang.org/book/ch09-00-error-handling.html

- **Ownership:** each value has one owner; assignment moves non-`Copy` values; borrow with `&` (shared) or `&mut` (exclusive, only one at a time).
- **Errors:** recoverable errors are `Result<T, E>`; propagate with `?`; `unwrap()`/`expect()` panic and belong in tests or truly impossible cases.
- **Option<T>** replaces null: `match`, `if let Some(x)`, `.unwrap_or(default)`.
- **Iterators:** `.iter().map(...).filter(...).collect::<Vec<_>>()`; `.enumerate()`, `.windows(2)`.
- Integer overflow panics in debug builds and wraps in release; use `checked_add` when it matters.
