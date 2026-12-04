---
name: coach-routing
description: Pick the fewest coaches that cover a question and write each a self-contained brief. Use as the orchestrator before bringing in coaches.
---

# Coach routing

## Who covers what

| Question is about | Bring in |
|---|---|
| A bug, stack trace, wrong output | `debugging-coach` |
| Reviewing a change, code quality, PR comments | `code-review-mentor` |
| Test cases, specs, edge cases, pytest | `qa-test-engineer` |
| Implementing a function or feature | `software-engineer-mentor` |
| Architecture, scaling, trade-offs | `systems-design-architect` |
| Input handling, secrets, auth, injection | `security-reviewer` |
| Scoring an attempt | `grader` |
| Trends in practice history | `progress-analyst` |
| Interviews, resume stories, job search | `career-coach` |
| AI-generated code, vague prompts, hallucinated APIs | `ai-code-auditor` |
| A new challenge | `puzzle-setter` |
| A new kind of coach | `agent-builder` |

## Rules

- Choose 1-3 coaches; 4 at most. One is fine for a one-area question.
- Each brief is self-contained: the full question, the challenge text if relevant, the learner's attempt, **whether the learner has submitted** (if not, the coach must stay on the hint ladder), and what to return.
- Don't route to yourself, and don't answer in the routing step.
