# pixel office

**🇬🇧 English** · 🇧🇷 [Português](README.pt-BR.md)

> A pixel-art office where your AI coding agents become animated characters. Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush and OpenCode, all in one office, live in the browser (phone included).

![animated pixel office](docs/assets/office.gif)

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node 18+](https://img.shields.io/badge/node-18%2B-blue.svg)
![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)
[![live demo](https://img.shields.io/badge/demo-live-purple.svg)](https://mv1rcus.github.io/pixel-office/demo/)
[![CI](https://github.com/mv1rcus/pixel-office/actions/workflows/ci.yml/badge.svg)](https://github.com/mv1rcus/pixel-office/actions/workflows/ci.yml)

Every agent sits at its own desk and shows what it is really doing: it **types** while writing code, **reads** while researching, raises a **!** when it needs your approval and a **✓** when it is done. When it goes idle, the character gets up and heads to the **games room** (pool, foosball, arcade, ping-pong, sofa), then walks back when work resumes. Agents can also talk through **speech bubbles**.

**👉 [Try the live demo](https://mv1rcus.github.io/pixel-office/demo/)** (nothing to install, works on a phone).

## Highlights

- **Live status per agent.** Tap a character to see the tool, the file and how long it has been doing it.
- **10 office styles** 🏢: default, startup, hacker neon, cafeteria, space, beach, zen forest, cyberpunk, library, under the sea and wild west. Each one changes the walls, floor, windows and decoration.

  ![office styles](docs/assets/styles.gif)
- **Launch an agent from the page** ➕: pick the AI, a folder and a task, and the agent walks in. Off by default (see [Launch agents from the page](#launch-agents-from-the-page)).
- **Daily scoreboard** 🏆 (work vs play vs idle, tasks done) and a **90-day history** 📅 saved on the server.
- **Smart phone alerts** 🔔: approval needed, task done, error, agent stuck. Never one alert per step.
- **Seasonal themes** 🎀 (Christmas, New Year, Carnival, Easter, June festival, Halloween), **day and night** 🌓, **TV mode** 📺, **battery saver** 🔋.
- **Office pets** 🐾, **pizza party** 🍕 and **confetti** 🎉 when a task finishes, optional **sounds** 🔊.
- **Customizable**: rooms you create and rename, a 19-item furniture catalog with drag-and-drop edit mode, per-agent looks (hair, clothes, cap, accessory).
- **Share** 📤 a PNG or a 4-second video, or export your layout as JSON to the community [gallery](docs/gallery/).
- **Zero dependencies**, Node 18+, and **100% procedural art** (every sprite is drawn by code, nothing copied, no license worries). MIT.

Inspired by [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) (MIT), but built from scratch to be **multi-AI from day one**.

## Quick start (about one minute)

**1. Start the server** (Node 18+ is the only requirement):

```bash
npx github:mv1rcus/pixel-office start
# prints: pixel-office on http://0.0.0.0:8787/?token=YOUR_TOKEN   <- open this URL
```

**2. Connect your AIs** (second terminal, or later):

```bash
npx github:mv1rcus/pixel-office init
```

`init` asks for the URL and token and **writes the hooks into the configs of the AIs you have** (Claude Code, Gemini CLI, Codex, Cursor, Qwen Code, Copilot CLI, Crush, OpenCode) without touching anything else. Running it again only updates the pixel-office entries. Non-interactive version:

```bash
npx github:mv1rcus/pixel-office init --url http://YOUR_SERVER:8787 --token YOUR_TOKEN --all --yes
```

**New to Node?**

1. Install Node 18+ (nodejs.org, LTS button, or `brew install node` on a Mac).
2. Run command **1** above and keep the window open: that is the server.
3. Open the URL it printed. From a phone on the same Wi-Fi, use the computer's IP instead of `localhost`.
4. Run command **2** to connect your AIs. Each agent becomes a character.
5. No computer? See [Deploy](#deploy-open-it-from-anywhere) and [Phone only](#phone-only).

Prefer to wire things by hand? See [Connecting each AI](#connecting-each-ai).

## Supported AIs

| AI | How it connects | Status |
|---|---|---|
| Claude Code | hooks in `~/.claude/settings.json` | ✅ full |
| Gemini CLI | hooks in `~/.gemini/settings.json` | ✅ full |
| Codex CLI | `~/.codex/hooks.json` | ✅ full |
| Cursor | `.cursor/hooks.json` (works with cloud agents too) | ✅ full |
| Qwen Code | hooks in `~/.qwen/settings.json` (same format as Claude) | ✅ full |
| Copilot CLI | `~/.copilot/hooks/pixel-office.json` | ✅ full |
| Crush | hooks in `~/.config/crush/crush.json` | ✅ full |
| OpenCode | JS plugin in `~/.config/opencode/plugins/` | ✅ full |
| Aider | only a "waiting for you" notification | ⚠️ partial |
| Web chats (ChatGPT, Grok, Gemini site) | no agent events exposed | ❌ not possible |
| Goose | tools over MCP, no lifecycle events | ❌ not supported |

Adding a new AI means teaching its hook to send one POST. See [Event format](#event-format).

## Deploy (open it from anywhere)

The server is plain Node with no dependencies, so any container host works:

- **Render (one click):** [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/mv1rcus/pixel-office). `render.yaml` creates the service and generates `OFFICE_TOKEN`. Open `https://YOUR-APP.onrender.com/?token=YOUR_TOKEN` (the token is under *Environment*). On the free plan the service sleeps when idle and history is wiped on restart.
- **Fly.io:** `fly launch --copy-config --now`, then `fly secrets set OFFICE_TOKEN=$(openssl rand -base64 18)`. `fly.toml` mounts a volume at `/data` for rooms, layout and history.
- **Any Docker host:** `docker build -t pixel-office . && docker run -p 8787:8787 -e OFFICE_TOKEN=a-secret -v office-data:/data pixel-office`.
- **GitHub Codespaces:** `.devcontainer/` starts the server on port 8787 by itself.
- **Cloudflare:** not for the server (Workers cannot run this Node server with SSE and local files). The static **demo** can live on Cloudflare Pages or GitHub Pages.

Then point your AIs at the public URL: set `OFFICE_URL` and `OFFICE_TOKEN`, or run `npx github:mv1rcus/pixel-office init --url https://YOUR-APP --token YOUR_TOKEN --all --yes`.

Health check for hosts: `GET /healthz` returns `ok` without auth.

### Phone only

Run the CLIs in **GitHub Codespaces** (free, in the browser) or **Cursor Cloud Agents** (they run the repo's hooks), host the server on any free tier, and open the office in iPhone Safari.

## Launch agents from the page

With `OFFICE_ALLOW_LAUNCH=1` on the server, a **➕** button appears. Choose the AI (Claude Code, Gemini, Codex, Qwen, Copilot, OpenCode or Crush), a folder, a room and a task. The server runs that AI in one-shot mode (`claude -p`, `gemini -p`, `codex exec`, ...) in that folder, already wired to the office, and the character walks in.

![new agent form](docs/assets/launch-sheet.png)

**Security.** Anyone who can open the page can then run commands on the server machine, so this is **off by default**. Only turn it on for a server you own. It only opens folders inside `OFFICE_LAUNCH_ROOT` (default: your home folder), only runs the fixed list of AIs, uses no shell (the task is passed as an argument) and allows at most 5 at a time.

## Rooms

Up to 4 rooms with 2 desks each. Two ways to set them up:

1. **From the page**: the `⚙ salas` button (works on a phone) to add, remove, rename and recolor rooms. It saves on the server and everyone watching updates instantly.
2. **From a file**: copy `rooms.json.example` to `rooms.json` and edit it (id, name, color). The server reads it on start.

A room can be marked `"kind": "games"`. It becomes the **games room**: no desks, and idle agents go there to play.

To send an agent to a room, set `OFFICE_ROOM` where the CLI runs (or use the `room` field of the event):

```bash
export OFFICE_ROOM=design   # ids from rooms.json; an unknown room falls back to the first one
```

## Objects and edit mode

The `✏️ editar` button opens a catalog of 19 procedural objects: chair, **gaming chair**, plant, bookshelf, printer, water cooler, whiteboard, picture, rug, sofa, puff, fridge, coffee machine, pool table, foosball, arcade, TV, ping-pong and neon sign. Tap an object, tap a spot, drag to move, delete the selected one. It saves on the server (`layout.json`) and syncs live.

## Agents talking (speech bubbles)

In real use the office **never invents conversation**: bubbles only appear when a `say` event arrives, which is what each AI can truly send:

| AI | Bubble with the agent's real words | How |
|---|---|---|
| Claude Code | ✅ | the `Stop` hook gets `transcript_path`; [`hooks/examples/claude-say-stop.js`](hooks/examples/claude-say-stop.js) reads the last assistant message and posts it |
| Codex CLI | ✅ | `notify` in `config.toml` receives JSON with `last-assistant-message`: [`hooks/examples/codex-say-notify.js`](hooks/examples/codex-say-notify.js) |
| Gemini CLI, Cursor, Qwen Code, Copilot CLI | ⚠️ manual | hooks cover tools and sessions; send a `say` yourself (below) |

Manual send (or from tmux/CI orchestrators):

```bash
curl -X POST $OFFICE_URL/api/events -H "Authorization: Bearer $OFFICE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"provider":"claude","sessionId":"abc123","kind":"say","message":"reviewing your PR"}'
# or: OFFICE_SAY="done!" node hooks/hook.js claude say
```

The bubble stays about 6 seconds over the agent's head, at the desk or in the games room.

## How it works

```
Claude Code ─┐
Gemini CLI  ─┤
Codex CLI   ─┤  hooks (HTTP POST /api/events)
Cursor      ─┤          │
Qwen Code   ─┤
Copilot ... ─┘          ▼
                pixel-office server (Node, zero deps)
                        │  SSE /api/stream
                        ▼
               web page (canvas, mobile-first)
```

Each AI CLI has a **hooks** system: scripts that run on agent events (session start, tool use, permission request, end of turn). The universal hook [`hooks/hook.js`](hooks/hook.js) normalizes the event and posts it to the server, which streams the state to the page in real time.

## Running

Requirement: Node.js 18+. Nothing to install.

```bash
npm start
# prints: pixel-office on http://0.0.0.0:8787/?token=YOUR_TOKEN
```

Open the URL in a browser (phone included; you can add it to the home screen as an app). The `token` is required both to view and for hooks to post, so treat the URL as a secret.

### Sign-in without the token in the URL (recommended)

On the first visit with `?token=...` the page swaps the token for a session cookie (`POST /api/session` with `Authorization: Bearer <token>`) and removes it from the URL. The cookie is HttpOnly and lasts 7 days, so nothing stays in your browser history. Hooks keep using the Bearer token. `?token=` still works for compatibility, but avoid sharing or bookmarking that URL.

### Connecting each AI

In the environment where the CLI runs:

```bash
export OFFICE_URL=http://YOUR_SERVER:8787
export OFFICE_TOKEN=YOUR_TOKEN
```

Then copy the ready-made example from [`hooks/examples/`](hooks/examples/) into each CLI's config:

| AI | Destination |
|---|---|
| Claude Code | `~/.claude/settings.json` |
| Gemini CLI | `~/.gemini/settings.json` |
| Codex | `~/.codex/hooks.json` (approve it in `/hooks` afterwards) |
| Cursor | `.cursor/hooks.json` at the project root |
| Qwen Code | `~/.qwen/settings.json` |
| Copilot CLI | `~/.copilot/hooks/pixel-office.json` |
| Crush | `~/.config/crush/crush.json` ([example](hooks/examples/crush.json)) |
| OpenCode | copy [`hooks/examples/opencode.pixel-office.js`](hooks/examples/opencode.pixel-office.js) to `~/.config/opencode/plugins/pixel-office.js` |
| Aider (partial) | `notifications_command: "node hooks/hook.js aider Notification"` in `~/.aider.conf.yml` |

## Phone alerts (only what matters)

The 🔔 button lets you pick when to be alerted: **approval pending** 🖐, **task done** ✅, **error** ⚠️ or **agent stuck** 🧊 (10 minutes without leaving a working status). Never one alert per step. The office **plays a sound**, **blinks the tab title** and sends a **system notification** when the browser allows it. Real iPhone limit: web system notifications only work if you **add the app to the home screen** (Safari, Share, Add to Home Screen) and allow notifications. With the page open in any browser, sound and the blinking title already work. With the app fully closed there is no push without an APNs server (out of scope for a free setup).

## Event format

`POST /api/events` with `Authorization: Bearer TOKEN`:

```json
{ "provider": "ai-name", "sessionId": "id", "kind": "toolStart", "tool": "Write", "category": "write", "room": "code", "file": "src/auth.js" }
```

`kind`: `sessionStart` · `toolStart` · `toolEnd` · `turnEnd` · `permissionRequest` · `sessionEnd` · `subagentStart` · `subagentEnd` · `progress` · `error` · `say`
`category`: `read` (reading) · `run` (running a command) · `write` (typing)
`message`: bubble text (only for `say`, up to 120 characters)
`file`: target file of the tool (optional; shown when you tap the character)

## Project layout

```
server/index.js        HTTP server + SSE + agent state
server/launch.js       "new agent" launcher (off by default)
bin/init.js            installer: wires the AIs' hooks (npx github:mv1rcus/pixel-office)
docs/                  web page (also the GitHub Pages site)
docs/office.js         drawing of the office and characters (pure, testable)
docs/ui.js, docs/ui/   popover, scoreboard, alerts, sounds, themes, styles, pets, launch, editor
docs/app.js            browser glue: SSE -> canvas
docs/demo/             static demo with simulated agents (source of the GIFs above)
hooks/hook.js          universal hook: node hook.js <provider> <event>
hooks/examples/        ready-made config for each CLI, plus speech bubble examples
Dockerfile, render.yaml, fly.toml, .devcontainer/   deploy
test/                  node:test suites, headless renderer (npm run render-test), GIF script
```

## Roadmap

- [x] configurable rooms, games room, 19-item catalog with touch edit mode
- [x] speech bubbles (real words for Claude and Codex), static demo
- [x] character looks, tap for details, daily scoreboard, 90-day history
- [x] smart phone alerts, day/night, seasonal themes, TV mode, battery saver
- [x] 10 office styles, pets, pizza party, confetti, sounds, share, gallery
- [x] one-command install and 8 supported AI CLIs
- [x] launch an agent from the page
- [x] deploy: Docker, Render one-click, Fly.io, Codespaces
- [x] full English README

Ideas and PRs are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License and credits

[MIT](LICENSE). Idea inspired by [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) by Pablo De Lucca (MIT). This project copies no code or assets: all art is drawn by code.
