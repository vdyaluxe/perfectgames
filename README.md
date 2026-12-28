<div align="center">

# Perfect Games

**Nine browser games: eight multiplayer games and live voice chat. No sign-up or downloads.**

Sequence · Codenames · Skip-Bo · Ludo · UNO · Phase 10 · Monopoly Deal · Open Mic · Tic-Tac-Toe

[![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express)](https://expressjs.com)
[![ws](https://img.shields.io/badge/WebSockets-ws-645b9e?logo=socket.io)](https://github.com/websockets/ws)
[![Vanilla JS](https://img.shields.io/badge/Frontend-Vanilla%20JS%20·%20Canvas%20·%20WebAudio-f7df1e?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/API)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Tests](https://img.shields.io/badge/tests-regression%20suite-success)](test/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com)

> Open any game, share a 6-letter room code (or a link), and friends join in one tap —
> on any device, with zero accounts. Rooms live **only in server memory** and vanish
> when the last person leaves. **Installable as a home-screen app** on phone or desktop.

</div>

---

## 📸 Screenshots

<table>
<tr><td width="50%"><img src="docs/screenshots/02-sequence.png" alt="Sequence"></td><td width="50%"><img src="docs/screenshots/03-uno.png" alt="UNO"></td></tr>
<tr><td align="center"><b>Sequence</b> — 5-in-a-row card & chip battle</td><td align="center"><b>UNO</b> — colors, skips, reverses, +2s</td></tr>
<tr><td width="50%"><img src="docs/screenshots/04-ludo.png" alt="Ludo"></td><td></td></tr>
<tr><td align="center"><b>Ludo</b> — classic race-to-home dice game</td><td></td></tr>
</table>

---

## 🎮 The games

| Game | Route | Players | What it is |
|---|---|---|---|
| **Sequence** | `/sequence` | 2–6 | Play cards, place chips, first to two 5-in-a-rows wins. Wild & one-eyed Jacks. |
| **Codenames** | `/codenames` | 1+ | Classic rival teams or cooperative Duet; play solo with clue/operative bots, choose bot difficulty, or invite friends. |
| **Skip-Bo** | `/skipbo` | 2–6 | Empty your personal Stock pile by building shared sequences from 1 to 12; Skip-Bo wilds, bots, and optional 500-point races. |
| **Ludo** | `/ludo` | 2–4 | Roll, capture, race home. 3D dice, smooth token glides. |
| **UNO** | `/uno` | 2–6 | Match colors & numbers, skip/reverse/+2/+4, call UNO! |
| **Phase 10** | `/phase10` | 2–6 | Collect sets and runs through ten phases; lay, hit, and race to go out. |
| **Monopoly Deal** | `/monopolydeal` | 2–5 | Build three different property sets, bank money, charge rent, and play action cards. |
| **Open Mic** | `/openmic` | 2–8 | Live peer-to-peer open-mic chat with a visible mute control. No audio is recorded or stored. |
| **Tic-Tac-Toe** | `/ttt` | 2 | Instant classic with an unbeatable Pro bot. |

The turn-based games support bots, friends on different devices, and same-device hotseat. Open Mic is live voice chat between friends.

### Open Mic connectivity

Open Mic loads ICE settings from the server at `/openmic/ice-config`: Google STUN plus a Metered Open Relay TURN fallback using short-lived credentials. TURN forwards WebRTC-encrypted media; the app server only relays signaling. The public demo relay is best-effort and its availability is not guaranteed. For a production relay, configure coturn (REST/shared-secret authentication) or another compatible service on the server with `OPENMIC_TURN_URLS` (comma-separated TURN URLs) and `OPENMIC_TURN_SHARED_SECRET`. The server signs 24-hour credentials and does not send the shared secret to browsers. Do not put that secret in client-side files. If ICE still fails, Open Mic displays the browser's ICE error code in the participant status.

- 🤖 **Play with Bots** — chill or pro bots fill supported game rooms instantly
- 👥 **Play with Friends → different devices** — room code + shareable link (with QR)
- 📱 **Play with Friends → same device** — hotseat / pass-and-play party mode

…plus live chat, rematch, reconnect-by-URL-token, synthesized sound effects, and an
**"Install App"** button so the whole hub can be added to a phone/desktop home screen
like a native app.

---

## ✨ Highlights worth reading

**1. Zero-friction multiplayer.** No accounts, no cookies, no localStorage. A room code
and a WebSocket are all that exist. Refresh the page and you rejoin automatically via a
token embedded in the URL — share only the token-free link with friends.

**2. Real-time by design.** One port serves HTTP **and** WebSockets (`/ws`), so it deploys
anywhere with zero proxy config — Docker, Render, Railway, a VPS behind Caddy, whatever.

**3. Server-authoritative with per-viewer privacy.** Every state push is built
per-player: private card hands and turn state are sent only to the right player (verified by tests).

**4. Pure-logic game engines.** `src/*.js` are dependency-free modules (state in, state
out, `now` injected for timers). Every rule — Sequence team alternation, UNO challenge
flow, and turn order are unit-tested without a server or DOM.

**5. Procedural audio.** All sound effects are synthesized at runtime with the WebAudio
API (oscillators + filtered noise) — zero audio files, ~10 KB total.

**6. Installable PWA.** A web app manifest + service worker let any browser "install"
Perfect Games to a home screen or desktop dock — standalone window, custom icon, offline
fallback screen — with zero impact on live WebSocket gameplay.

**7. Made for phones first.** Pointer events, touch-friendly targets, responsive boards
that refit to any screen, and no horizontal overflow — verified in a real mobile viewport.

---

## 🧰 Tech stack

### Backend
| | |
|---|---|
| **Node.js** (≥18) | HTTP server, static files, room lifecycle |
| **Express 4** | Routing + static serving |
| **ws** (WebSocket) | Real-time state sync, chat, keep-alive pings |
| **In-memory rooms** | No database at all — `Map` of rooms, swept when empty |

### Frontend (zero frameworks, zero build step)
| | |
|---|---|
| **Vanilla JavaScript (ES6+)** | One small client per game + shared modules |
| **Web Audio API** | Procedurally synthesized SFX — no audio files |
| **CSS3** | Custom properties (design tokens), Grid/Flexbox, keyframe animations, `clamp()` responsive type |
| **Inline SVG** | Feather-style icon set with brand glyphs (WhatsApp/Telegram share) |
| **Web App Manifest + Service Worker** | Installable PWA — home-screen icon, standalone window, offline fallback |

### Architecture notes
- **Clients** (`public/<game>/`): mode-select → bot/friends/hotseat modals → lobby
  (room-code hero + copy/QR) → game → rematch. Shared assets in `public/shared/`.
- **Engines** (`src/`): pure game rules for six turn-based games; Open Mic is a separate live WebRTC voice-room demo.
- **Server** (`server.js`): rooms, seats, reconnects, bots scheduling, turn scheduling, per-viewer state builders.
- **PWA layer** (`public/manifest.webmanifest`, `public/sw.js`, `public/shared/pwa.js`):
  network-first service worker (never intercepts `/ws`), install-prompt handling shared
  by every page.

### Testing (`npm test`)
| Suite | What it covers |
|---|---|
| `test/*-unit.js` | Engine rules for the six turn-based games |
| `test/*-dom.js`, `seq-ui.js` | Client rendering via **jsdom** with a mocked WebSocket (state → DOM → sent messages) |
| `test/flow.js` | Additional end-to-end flow against a live server (start it first) |
| CI | GitHub Actions runs `npm ci && npm test` on every push ([workflow](.github/workflows/ci.yml)) |

---

## 🚀 Getting started

```bash
npm install
npm start            # → http://localhost:8080
npm test             # full regression suite
```

Open http://localhost:8080 → pick a game → play solo, **with Bots**, or **with Friends** (share a room code), depending on the game.

> Tip: open the same URL on your phone (same Wi-Fi) to feel the real multiplayer loop —
> and tap **Install App** in the header to add it to your home screen.

### Project structure

```
├── server.js              # Express + ws — rooms, reconnects, bots, timers
├── src/                   # Pure game engines (no I/O, unit-tested)
│   └── sequence.js  ludo.js  uno.js  monopolydeal.js  ttt.js
├── public/                # Zero-build frontends
│   ├── index.html         # Hub
│   ├── manifest.webmanifest, sw.js, offline.html   # PWA
│   ├── icons/              # App icons (all sizes + maskable + favicon)
│   ├── shared/             # icons.js, sound.js (WebAudio), pwa.js, vendor/qrcode.js
│   └── <game>/             # index.html + style.css + app.js per game
├── test/                  # Engine units + jsdom client suites (npm test)
├── docs/screenshots/      # current README screenshots
├── scripts/capture-screenshots.js  # Puppeteer script that (re)generates the screenshots
├── Dockerfile             # node:20-alpine, multi-stage ready
├── render.yaml            # One-click Render.com blueprint (free tier)
└── .github/workflows/ci.yml
```

---

## 📲 Installable as an app (PWA)

Perfect Games ships a full **Progressive Web App** setup — no app store needed:

- Tap **Install App** in the hub header (or the ⤓ icon in any game's header).
- **Android / desktop Chrome & Edge:** installs instantly to the home screen / app dock
  as a standalone window with its own icon.
- **iOS Safari:** tap **Share ⬆️ → Add to Home Screen** (iOS doesn't expose an automatic
  install prompt, so the button shows these steps instead).
- Works offline just enough to show a friendly reconnect screen — gameplay itself always
  needs a live connection, since rooms are real-time and server-side by design.

---

## ☁️ Deploy anywhere

The server honors `PORT` and serves HTTP + WS on one port — nothing else to configure.

- **Render** — push the repo → *New → Blueprint* (ships with `render.yaml`), or
  *New → Web Service → Public Git Repository* (runtime: Docker). Free tier friendly.
- **Docker** — `docker build -t perfect-games . && docker run -p 8080:8080 perfect-games`
- **Any VPS** — `npm install && npm start`, put Caddy/nginx in front for HTTPS.

> Free-tier note: rooms are in-memory, so a cold sleep simply clears open rooms —
> nothing to lose, nothing to migrate.

---

## 🤖 How this project was built (AI-assisted)

This project was developed **collaboratively with an AI coding assistant** — the
assistant implemented the engines, clients, tests and fixes from human requirements,
with the human reviewing behaviour, deciding scope, and testing the retained games in real browsers before sign-off. Concretely:

1. **Human spec** — "a no-sign-up multiplayer Sequence, then Ludo/Uno/TTT", later
   Open Mic and PWA installability.
2. **AI implemented** each pure-logic engine + server wiring + client UI + tests.
3. **Human feedback loops** drove refinements: token blink bugs, card-legibility
   redesigns, popup removals, music removal, game-type regressions, and full new games.
4. **AI verified** with headless-Chrome mobile walkthroughs, WebSocket end-to-end
   scripts and the regression suite; humans play-tested on real phones via temporary
   public tunnels.

Tools: Node.js, iterative prompting, Puppeteer-driven browser testing, Cloudflare quick
tunnels for live demos. Prompt snippets and iteration history are available on request.

---

## 📄 License

[MIT](LICENSE) © 2026 Perfect Games

*Sequence™ is a trademark of JAX Games / Buffalo Studios; this project is a fan-made
implementation for learning purposes, not affiliated with or endorsed by them.*
