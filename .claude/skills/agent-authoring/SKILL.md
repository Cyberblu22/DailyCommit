---
name: agent-authoring
description: Create or improve agents and skills that follow this team's conventions. Use when adding a new coach or skill.
---

# Agent authoring

Docs: https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/skills

## A new agent

- File: `.claude/agents/<kebab-name>.md` with frontmatter `name`, `description` (when to use it, written for the router), `model` (opus for judgment, sonnet for coaching, haiku for simple summaries), `color`, `skills` (always the three core skills: knowledge-first, learner-context, socratic-hinting; then reused specialist skills).
- Body sections: title and one-line job; **Who you are** (name, Voice, Working style, signature line); Focus areas; Questions you always ask; Deliverables; How you work; Coaching rules if it coaches challenges.
- Create `knowledge/<name>/README.md` describing what documents belong there.
- Add it to `docs/expert-roster.md` and `docs/agent-brains.md`.

## A new skill

- Folder `.claude/skills/<kebab-name>/SKILL.md` with `name` and `description` (what it is and when to use it).
- A short, numbered method. Reuse before you write: check the roster's skill table first.

## Quality bar

One focused job per agent; distinct personality; never gives solutions before submission.
