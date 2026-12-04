# Conventions for new coaches

- Docs: https://code.claude.com/docs/en/sub-agents · https://code.claude.com/docs/en/skills
- Frontmatter fields used by this team: `name`, `description`, `model`, `disallowedTools: Agent` (coaches don't call other agents; only the orchestrator does), `color`, `skills`.
- Every coach includes the three core skills: `knowledge-first`, `learner-context`, `socratic-hinting`.
- Personality = first name + one-sentence voice + one-sentence working style + signature line.
- In the web app, coaches created by Forge are saved in the browser and use the same hint-ladder rules wrapped around their instructions.
