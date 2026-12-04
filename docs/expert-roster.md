# Expert roster: the DailyCommit coaching team

*Built December 2026 from the research in this folder (see [README.md](README.md)). Every role below is a Claude Code project subagent in `.claude/agents/`, and every skill is a project skill in `.claude/skills/<skill-name>/SKILL.md`. See [CLAUDE.md](../CLAUDE.md) for how to use the team. Models and personalities are in [agent-brains.md](agent-brains.md); each agent's notes are in `knowledge/<agent-name>/`.*

**Totals:** 18 agents (16 coaches + orchestrator + agent builder), 3 core skills, 21 specialist skills.

## Part 1: The agents

| ID | Agent (file name) | Role | Domain | One-line job description | Specialist skills |
|---|---|---|---|---|---|
| A01 | `orchestrator` | **Head Coach (Orchestrator)** | Leadership | Runs the coaching team: takes any question, decides which coaches to bring in, and combines their advice into one answer. | coach-routing, team-synthesis, progress-analysis, design-tradeoffs |
| A02 | `puzzle-setter` | **Challenge Designer** | Curriculum | Writes the daily and bonus challenges for all five tracks, each with a hidden answer key and a grading rubric. | challenge-authoring, rubric-grading, progress-analysis, scientific-debugging, test-design, prompt-writing |
| A03 | `debugging-coach` | **Debugging Coach** | Debug track | Coaches the Debug track: teaches a scientific debugging method and guides the learner to the root cause with hints, never the fix. | scientific-debugging, test-design, walkthrough-writing |
| A04 | `code-review-mentor` | **Senior Code Reviewer** | Review track | Coaches the Review track: teaches what to look for in a pull request and how to write clear, prioritised review comments. | code-review-checklist, clean-code-heuristics, secure-coding-checklist, test-design, walkthrough-writing |
| A05 | `qa-test-engineer` | **QA & Test Engineer** | QA track | Coaches the QA track: teaches test design from a spec (partitions, boundaries, invalid input, properties) and how to write good tests. | test-design, scientific-debugging, walkthrough-writing |
| A06 | `software-engineer-mentor` | **Software Engineering Mentor** | Build track | Coaches the Build track: guides the learner from requirement to small, readable, tested code, one step at a time. | clean-code-heuristics, design-tradeoffs, test-design, scientific-debugging, code-review-checklist, walkthrough-writing |
| A07 | `systems-design-architect` | **Systems Design Architect** | Design | Coaches design thinking: small system designs, trade-offs, scaling steps and failure modes, at a level an entry-level interview expects. | design-tradeoffs, clean-code-heuristics, secure-coding-checklist, walkthrough-writing |
| A08 | `ai-code-auditor` | **AI Code Auditor** | Audit track | Coaches the Audit track: teaches how to read AI-generated code critically and how to rewrite the prompt that produced it. | ai-code-audit, prompt-writing, code-review-checklist, secure-coding-checklist, test-design, walkthrough-writing |
| A09 | `security-reviewer` | **Security Reviewer** | Security | Teaches secure-coding habits: spots injection, secrets, authorization and validation issues, and explains the fix direction. | secure-coding-checklist, code-review-checklist, walkthrough-writing |
| A10 | `grader` | **Assessment Judge** | Assessment | Grades every submitted attempt against the challenge rubric: a fair score, what was right, what was missed, and one thing to practise. | rubric-grading, walkthrough-writing |
| A11 | `progress-analyst` | **Progress Analyst** | Progress | Reads the learner's history (scores, hints, tracks, streak) and reports trends, weak spots and what to practise next. | progress-analysis |
| A12 | `career-coach` | **Interview & Career Coach** | Career | Connects daily practice to the job search: turns solved challenges into interview stories and practises how to explain them. | interview-storytelling, design-tradeoffs |
| A13 | `nltk-expert` | **NLTK Expert** | NLP | Owns the NLTK side of DailyCommit (the in-browser writing check and corpus statistics) and coaches the learner on NLTK for their NLP course. | nltk-methods, nlp-evaluation, pyodide-runtime, test-design |
| A14 | `spacy-expert` | **spaCy Expert** | NLP | Owns the spaCy side of DailyCommit (concept and tool tagging, task extraction from the dependency parse) and coaches the learner on spaCy for their NLP course. | spacy-methods, nlp-evaluation, netlify-python-build |
| A15 | `pyodide-engineer` | **Pyodide Engineer** | NLP platform | Runs NLTK live in the browser with self-hosted Pyodide: pinned runtime, the NLTK wheel, the regex shim, NLTK data, and the Web Worker. | pyodide-runtime, netlify-python-build |
| A16 | `nlp-pipeline-engineer` | **NLP Pipeline Engineer** | NLP platform | Owns the Netlify build: Python dependencies, nlp/build_nlp.py, the order of build steps, and the CI check that runs the real pipeline. | netlify-python-build, spacy-methods, nltk-methods |
| A17 | `nlp-evaluator` | **NLP Evaluator** | NLP quality | Measures how well the NLP actually works (tone accuracy, held-out results, tagging coverage) and reports errors honestly. | nlp-evaluation, nltk-methods, spacy-methods |
| A18 | `agent-builder` | **Agent Builder (Meta Agent)** | Meta | Creates new coaching agents and skills, and improves existing ones, following this team's conventions. | agent-authoring, challenge-authoring, prompt-writing |

### Which coach owns which track

| Track | Lead coach | Often brought in |
|---|---|---|
| Debug | `debugging-coach` | `qa-test-engineer` (regression test) |
| Review | `code-review-mentor` | `security-reviewer` (security issues) |
| QA | `qa-test-engineer` | `debugging-coach` |
| Build | `software-engineer-mentor` | `systems-design-architect` (design days) |
| Audit | `ai-code-auditor` | `security-reviewer`, `code-review-mentor` |
| NLP (the app's NLTK + spaCy features, and NLP course questions) | `nltk-expert`, `spacy-expert` | `pyodide-engineer`, `nlp-pipeline-engineer`, `nlp-evaluator` |
| Every submission | `grader` | the track coach writes the walkthrough |

## Part 2: The skills

One skill can be shared by several agents, so each method is written once.

| Skill | Type | What it is | Used by |
|---|---|---|---|
| `knowledge-first` | core | Read the agent's knowledge folder and the research pack before answering; cite files by path. | orchestrator, puzzle-setter, debugging-coach, code-review-mentor, qa-test-engineer, software-engineer-mentor, systems-design-architect, ai-code-auditor, security-reviewer, grader, progress-analyst, career-coach, nltk-expert, spacy-expert, pyodide-engineer, nlp-pipeline-engineer, nlp-evaluator, agent-builder |
| `learner-context` | core | Tailor language, examples and difficulty to the learner profile (Python first, hints over solutions, short sessions). | orchestrator, puzzle-setter, debugging-coach, code-review-mentor, qa-test-engineer, software-engineer-mentor, systems-design-architect, ai-code-auditor, security-reviewer, grader, progress-analyst, career-coach, nltk-expert, spacy-expert, pyodide-engineer, nlp-pipeline-engineer, nlp-evaluator, agent-builder |
| `socratic-hinting` | core | The three-level hint ladder and Socratic questions; never reveal the solution before submission. | orchestrator, puzzle-setter, debugging-coach, code-review-mentor, qa-test-engineer, software-engineer-mentor, systems-design-architect, ai-code-auditor, security-reviewer, grader, progress-analyst, career-coach, nltk-expert, spacy-expert, pyodide-engineer, nlp-pipeline-engineer, nlp-evaluator, agent-builder |
| `coach-routing` | specialist | Pick the fewest coaches that cover a question and write each a self-contained brief. | orchestrator |
| `team-synthesis` | specialist | Merge several coaches' advice into one answer with one next step; resolve conflicts. | orchestrator |
| `progress-analysis` | specialist | Turn the learner's history (scores, hints, tracks, streak) into trends, weak spots and one recommendation. | orchestrator, puzzle-setter, progress-analyst |
| `challenge-authoring` | specialist | Write a daily or bonus challenge with one planted lesson, an answer key, hints and a rubric, in the app's JSON format. | puzzle-setter, agent-builder |
| `rubric-grading` | specialist | Score an attempt against a rubric with partial credit and the hint cap; output the SCORE line format. | puzzle-setter, grader |
| `scientific-debugging` | specialist | Reproduce, hypothesise, test, narrow, fix the cause, prove with a regression test. | puzzle-setter, debugging-coach, qa-test-engineer, software-engineer-mentor |
| `code-review-checklist` | specialist | What to look for in a change (design to context) and how to write severity-labelled comments. | code-review-mentor, software-engineer-mentor, ai-code-auditor, security-reviewer |
| `test-design` | specialist | Equivalence partitions, boundary values, invalid input, state, properties; pytest/Rust/node:test basics. | puzzle-setter, debugging-coach, code-review-mentor, qa-test-engineer, software-engineer-mentor, ai-code-auditor, nltk-expert |
| `clean-code-heuristics` | specialist | Naming, small functions, error handling, code smells, complexity. | code-review-mentor, software-engineer-mentor, systems-design-architect |
| `design-tradeoffs` | specialist | Small-system design checklist and how to reason about trade-offs. | orchestrator, software-engineer-mentor, systems-design-architect, career-coach |
| `secure-coding-checklist` | specialist | The OWASP-based habits every change should pass. | code-review-mentor, systems-design-architect, ai-code-auditor, security-reviewer |
| `ai-code-audit` | specialist | Read AI-generated code against the prompt that produced it: hallucinations, ignored or invented requirements, insecure defaults. | ai-code-auditor |
| `prompt-writing` | specialist | Write precise prompts for code generation: goal, I/O with example, constraints, edge cases, what not to add, how it will be checked. | puzzle-setter, ai-code-auditor, agent-builder |
| `nltk-methods` | specialist | How this repo uses NLTK: tokenizers, stopwords, FreqDist, collocations, VADER and its code-review lexicon; build/browser parity rules. | nltk-expert, nlp-pipeline-engineer, nlp-evaluator |
| `spacy-methods` | specialist | How this repo uses spaCy: en_core_web_sm, EntityRuler before ner, noun chunks, dependency-parse task extraction. | spacy-expert, nlp-pipeline-engineer, nlp-evaluator |
| `pyodide-runtime` | specialist | Running NLTK in the browser with self-hosted Pyodide: manifest, wheel, regex shim, NLTK data, worker, parity test. | nltk-expert, pyodide-engineer |
| `netlify-python-build` | specialist | What Netlify can run (Python only at build time, JS/Go functions) and this repo's three-step build. | spacy-expert, pyodide-engineer, nlp-pipeline-engineer |
| `nlp-evaluation` | specialist | Measure NLP quality honestly: labelled dev vs held-out sets, accuracy, harsh-label precision/recall, error analysis. | nltk-expert, spacy-expert, nlp-evaluator |
| `walkthrough-writing` | specialist | How to write the post-submission walkthrough: cause, fix, lesson, related practice. | debugging-coach, code-review-mentor, qa-test-engineer, software-engineer-mentor, systems-design-architect, ai-code-auditor, security-reviewer, grader |
| `interview-storytelling` | specialist | Turn practice into honest, two-minute interview stories. | career-coach |
| `agent-authoring` | specialist | Create or improve agents and skills that follow this team's conventions. | agent-builder |
