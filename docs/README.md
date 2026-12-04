# DailyCommit research pack

*Built December 2026. This folder is the shared library for the DailyCommit coaching team. Every agent in `.claude/agents/` reads the files relevant to its job before it answers.*

**The use case:** a daily software-engineering workout, like chess.com's daily puzzle. You get one short challenge a day, rotating through five disciplines (**Debug, Review, QA, Build, Audit**; Audit means reading poorly generated or poorly prompted AI code). A team of AI coaches helps you without handing you the answer: they give graduated hints, grade your attempt against a rubric, explain the walkthrough only after you submit, and track your streak and weak spots. You can also put several coaches in a **Team Room** and ask them a question together (like Experts21's "Ask the whole team").

## Files

| File | What it covers | Main readers |
|---|---|---|
| [01-daily-practice-science.md](01-daily-practice-science.md) | Why a short daily challenge works: retrieval practice, spacing, desirable difficulties, deliberate practice, streak design | orchestrator, puzzle-setter, progress-analyst |
| [02-debugging.md](02-debugging.md) | A repeatable debugging method, tools (pdb, logging, git bisect), common bug families | debugging-coach |
| [03-code-review.md](03-code-review.md) | What good reviewers look for, how to write review comments, severity labels | code-review-mentor |
| [04-qa-and-testing.md](04-qa-and-testing.md) | Test design (equivalence classes, boundaries, property-based tests), the test pyramid, pytest and Rust test basics | qa-test-engineer |
| [05-engineering-and-design.md](05-engineering-and-design.md) | Building small features well: requirements, decomposition, naming, error handling, trade-offs | software-engineer-mentor, systems-design-architect |
| [06-hints-and-tutoring.md](06-hints-and-tutoring.md) | How the coaches give hints: the three-level hint ladder, Socratic questions, when to reveal | every coach |
| [07-security-basics.md](07-security-basics.md) | The security habits a junior engineer should check in every change | security-reviewer, code-review-mentor |
| [08-netlify-architecture.md](08-netlify-architecture.md) | What Netlify can run and the architecture we chose for the web app | agent-builder, everyone building the app |
| [09-learner-profile.md](09-learner-profile.md) | Who the learner is and what "good" looks like for them | every agent |
| [11-reading-ai-generated-code.md](11-reading-ai-generated-code.md) | How AI-generated code fails (hallucinated packages, security weaknesses, ignored requirements) and how to rewrite the prompt | ai-code-auditor, security-reviewer, code-review-mentor |
| [12-nlp-features.md](12-nlp-features.md) | The NLP final: what NLTK and spaCy each do in the app, what Netlify can run, the build/browser architecture | nltk-expert, spacy-expert, pyodide-engineer, nlp-pipeline-engineer, nlp-evaluator |
| [10-sources.md](10-sources.md) | Every source used, with links | everyone |
| [decision-log.md](decision-log.md) | Decisions already made, so agents don't reopen them | orchestrator |
| [expert-roster.md](expert-roster.md) | The team: every agent and every skill | everyone |
| [agent-brains.md](agent-brains.md) | Each agent's model, name and personality | everyone |
| [how-to-talk-to-your-coaches.md](how-to-talk-to-your-coaches.md) | Example prompts for one coach or the whole team | the learner |
