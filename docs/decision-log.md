# Decision log

| # | Date | Decision | Why |
|---|---|---|---|
| D1 | 2026-12-04 | The product is a **daily** challenge (one per day, same for everyone), modelled on chess.com's daily puzzle | A habit needs one small, obvious task a day |
| D2 | 2026-12-04 | Five rotating tracks: **Debug, Review, QA, Build, Audit** | Covers the engineering loop; interleaving is a desirable difficulty |
| D3 | 2026-12-04 | Coaches give **graduated hints (3 levels), never the solution before submission** | The learner wants hints and docs, not answers; retrieval practice |
| D4 | 2026-12-04 | Each hint lowers the day's maximum score by 15 points | Makes hints a real choice, like puzzle rating |
| D5 | 2026-12-04 | Streak counts days with a submitted attempt, not a perfect score | Protects the habit on hard days |
| D6 | 2026-12-04 | Default language Python; JavaScript and Rust about one day in five | Matches the learner's strengths and current Rust learning |
| D7 | 2026-12-04 | Deploy on Netlify; Claude API calls only in a Netlify Function; key in `ANTHROPIC_API_KEY` | Assignment requirement; keeps the key out of the browser |
| D8 | 2026-12-04 | Zero npm dependencies; agents read from `.claude/` at build time | Reliable builds; one source of truth for agents |
| D9 | 2026-12-04 | Progress stored in the browser (`localStorage`) | No accounts or database needed for one learner |
| D11 | 2026-12-04 | Added the **Audit** track and the `ai-code-auditor` coach (Echo): read poorly generated / poorly prompted code and rewrite the prompt | Learner request: most code they will read is AI-written; see docs/11 |
| D12 | 2026-12-04 | **Team Room**: the learner picks several coaches (or lets Ada pick), all answer in parallel, Ada synthesises, follow-ups go to the same team; teams can be saved | Learner request: talk to several agents at once, like Experts21 |
| D10 | 2026-12-04 | The app can **create new coaches** through the agent-builder, saved in the browser | The assignment is about creating *and* using agents |
