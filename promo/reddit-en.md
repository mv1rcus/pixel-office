# Promo — Reddit (English)

> DRAFT — waiting for Marcus's approval before posting. Do not publish without it.

Suggested communities: r/SideProject, r/ClaudeCode.

> Mídia / media: ../docs/assets/office.gif (hero) and ../docs/assets/styles.gif (10 styles).

## Title

I built a pixel-art office where my AI agents (Claude, Gemini, Codex, Cursor) work as little animated characters

## Body

I always wanted to see what my agents were doing without staring at logs, so I built **pixel office**: a pixel-art office where each agent sits at a desk and shows what it's actually doing.

- **types** while writing code, **reads** while researching
- raises a **!** when it needs my approval and a **✓** when it's done
- when idle, it gets up and plays pool in the **games room**
- 10 office styles (beach, cyberpunk, library, wild west...), day scoreboard, seasonal themes, day/night cycle, office pet and TV mode
- launch an agent right from the page, and one-click deploy (Render/Fly/Docker) so you can open it from your phone

It works with Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush and OpenCode at the same time — each AI just needs one hook in its config (the repo has the ready-made snippet for each). The server is Node 18+ with **zero dependencies** and the art is 100% procedural (nothing copied). MIT licensed.

You can see it running with zero setup, even on your phone:

👉 Demo: https://mv1rcus.github.io/pixel-office/demo/
👉 Repo: https://github.com/mv1rcus/pixel-office

Feedback, issues and PRs welcome.
