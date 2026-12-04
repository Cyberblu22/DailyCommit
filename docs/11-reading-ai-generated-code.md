# 11 · Reading poorly generated (and poorly prompted) code

## Why this is its own track

Much of the code a new engineer reads today was written by an AI assistant, and much of it was written from a vague prompt. That code usually *looks* finished: tidy formatting, confident comments, plausible names. The skill is reading past that surface. The **Audit** track trains it: you get the prompt someone typed and the code the AI produced, and you audit both.

## What the research says

- **Hallucinated packages.** One large study (USENIX Security 2025) generated 576,000 Python and JavaScript samples from 16 LLMs and found 19.7% of the packages they referenced did not exist. Commercial models hallucinated far less than open models (about 5.2% vs 21.7%). Hallucinated names often **repeat** across runs, which enables "slopsquatting": an attacker registers the fake name and publishes malware under it.
- **Security weaknesses.** An empirical study of Copilot-generated snippets found in public GitHub projects reported security weaknesses in roughly 29.5% of Python and 24.2% of JavaScript snippets, spread across many CWE types (command injection among the most common). Feeding static-analysis warnings back to the assistant fixed up to about 55.5% of them.
- **Optimised for acceptance.** The same study notes that suggestion tools are rewarded for code the user accepts, not for readability or correctness. Code that looks right is exactly what they produce.

## Failure modes to look for

| Failure mode | What it looks like | Check |
|---|---|---|
| **Hallucinated API or package** | `import fastcsv`, `requests.get_json(...)`, `df.drop_nulls()` on pandas | Does this exist in the official docs for the installed version? |
| **Ignored requirement** | Prompt says "case-insensitive", code compares raw strings | Re-read the prompt line by line against the code |
| **Invented requirement** | Adds caching, retries, a CLI and a config file nobody asked for | Is each piece traceable to the prompt? |
| **Happy-path only** | No handling of empty input, missing keys, network errors | Run the edge cases from `04-qa-and-testing.md` in your head |
| **Confident wrong comments** | `# O(n) time` above a nested loop; docstring disagrees with code | Trust the code, not the comment |
| **Swallowed errors** | `except Exception: pass`, returning `None` "to be safe" | What does the caller see when it fails? |
| **Insecure defaults** | f-string SQL, `shell=True`, `verify=False`, hardcoded keys | `07-security-basics.md` checklist |
| **Plausible but outdated** | Deprecated APIs (`datetime.utcnow()`), old library versions | Check the current docs |
| **Tests that can't fail** | Tests that re-implement the function, or assert on mocks only | Would this test fail if the code were wrong? |
| **Copy-paste drift** | Near-duplicate functions that differ in one subtle place | Diff the duplicates |

## Reading prompts: why the code went wrong

Poor prompts produce poor code in predictable ways:

| Prompt problem | Result |
|---|---|
| No inputs/outputs or examples | The model guesses the format |
| No edge cases or constraints | Happy-path code |
| No environment (language version, allowed libraries) | Hallucinated or unavailable packages |
| Several tasks in one sentence | Half of them done, half silently skipped |
| No definition of "done" (tests, error behaviour) | Untestable code |
| Ambiguous words ("clean", "fast", "handle errors") | The model picks a meaning for you |

A strong rewritten prompt states: the goal, inputs and outputs with one example, constraints (language version, standard library only, performance), edge cases and error behaviour, what *not* to add, and how the result will be checked (tests).

## What a strong Audit answer contains

1. Issues found, **ranked by severity**, each tied to a line and to the prompt (ignored, invented or broken).
2. Any hallucinated or unverified API named explicitly, with how you'd verify it.
3. Which problems came from the **prompt** and which from the **model**.
4. A **rewritten prompt** that would have prevented the main issues.
5. One or two tests you'd run before trusting the code.

## Sources

- Spracklen et al., *We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs* (USENIX Security 2025). https://arxiv.org/abs/2406.10279
- The Register, *LLMs can't stop making up software dependencies* (2025). https://www.theregister.com/2025/04/12/ai_code_suggestions_sabotage_supply_chain/
- Fu et al., *Security Weaknesses of Copilot-Generated Code in GitHub Projects: An Empirical Study* (ACM TOSEM 2025). https://arxiv.org/abs/2310.02059
