# 03 · Code review

## What a reviewer looks for

Google's engineering-practices guide lists the areas a reviewer checks, in roughly this order of importance:

1. **Design** – do the pieces fit, and does this belong here?
2. **Functionality** – does it do what the author intended, for users and edge cases (including concurrency)?
3. **Complexity** – is it harder to read than it needs to be? Is it over-engineered for needs that don't exist yet?
4. **Tests** – are there tests, and would they actually fail if the code broke?
5. **Naming** – are names clear without being long?
6. **Comments** – do comments explain *why*, not *what*?
7. **Style** – does it follow the style guide? Personal preferences are marked non-blocking.
8. **Consistency** – match the guide; otherwise match the surrounding code.
9. **Documentation** – are README/usage docs updated when behaviour changes?
10. **Every line** – read all of it; say what you didn't review.
11. **Context** – look at the whole file and system, not only the diff.
12. **Good things** – say what was done well.

The guide's standard: approve a change once it clearly improves the overall health of the code, even if it isn't perfect.

## How to write review comments

- **Be specific and kind.** Comment on the code, not the person. "This loop re-reads the file each time" beats "this is slow".
- **Explain why.** A comment with a reason teaches; a comment without one only commands.
- **Label severity.** Use prefixes so the author knows what blocks the merge:
  - `blocking:` a bug, security hole, data loss or broken contract
  - `should:` a real problem worth fixing now, but not a bug
  - `nit:` small style or naming point, optional
  - `question:` you don't understand something yet
  - `praise:` something done well
- **Suggest, don't rewrite.** Point at the direction; let the author do the work.
- **Prefer small changes.** Small PRs get faster, better reviews.

## What a strong review answer contains (for the daily challenge)

- Finds the **blocking** issues first (correctness, security, data loss).
- Each comment points at a line, says what's wrong, why it matters, and what direction to take.
- Separates blocking from nits; doesn't drown a real bug in style comments.
- Notices what's missing (tests, error handling, docs), not only what's there.
- Says one thing that is good.
- Ends with a verdict: approve, approve with comments, or request changes.
