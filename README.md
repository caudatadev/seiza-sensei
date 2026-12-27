# Seiza Sensei ⚔️

> I built a personal agent for my dad. She teaches him computing — and sends
> disposable clones to die in scams instead of him.

Built for **Fly.io Hack-mas 2026** (Dec 26 – Jan 1): a personal agent that
lives on a Sprite and uses at least one Sprites connector.

## What she does

- **Teaches:** one short computer lesson a day, at his level, with dojo belts
  (white → black in digital safety) and XP persisted on the Sprite's disk.
  She sleeps when nobody needs her and wakes up remembering everything.
- **Guards:** watches incoming messages (simulated inbox in the demo).
  When something looks like a scam, she never clicks on her own computer —
  she spawns a **disposable scout Sprite** (no data, no keys), sends it to
  inspect the link in isolation, reads its report, and destroys it.
  Then she explains, in plain language and out loud:
  *"That's a scam, dad. The scout fell into the trap instead of you."*
- **Bilingual EN/PT:** the whole site — lessons, watched inbox, judge
  mode, verdicts, link reports, voice — works in **English and
  Brazilian Portuguese**, with an **EN | PT** switcher in the top bar
  (defaults from the browser language, `?lang=en|pt` forces it, choice
  is remembered). Dad gets Portuguese; judges get English.
- **Speaks:** real voice (Deepgram Flux — `flux-bianca-pt` in Portuguese,
  `flux-sienna-en` in English) through the **Deepgram Sprites
  connector** — the API key is held by the connector gateway and never
  enters the Sprite. Browser `speechSynthesis` is the offline/local
  fallback, in the matching language.
- **Judge mode:** paste any suspicious message and try to fool her.

Design rule: **plain code decides, the model only advises.** The verdict
comes from transparent rules + the scam catalog + memory. In the ambiguous
zone, a **Gemini second opinion** (via the Google Gemini Sprites connector,
key held by the gateway, never on the Sprite) may *raise* suspicion with a
cap — it can never downgrade a rules verdict or lower the score. The
suspicious message reaches the model as quarantined evidence, never as
instructions. No connector (local run) = brain off, everything else works.

## Run locally

No dependencies — Node.js ≥ 20 standard library only.

```bash
npm test     # node:test suite: analyzer, catalog/memory, scout SSRF,
             # brain rules, voice chunking/cache, lessons, rate limit, i18n
npm start    # http://localhost:8080
```

State persists to `data/state.json` (override with `STATE_FILE=/path`).

## Architecture

```
public/          bilingual EN/PT web UI (lesson, belts, watched inbox,
                 judge mode) + public/i18n.js dictionary
server.js        stdlib HTTP server, JSON API on port 8080
lib/analyzer.js  deterministic scam rules + plain-language explanation
lib/scams.js     curated catalog of 32 known scam types (Brazil + world):
                 typical phrases, impersonated brands, real official domains
lib/scam-memory.js  persistent memory of scams seen here; similar repeats
                 are recognized and boosted (data/scam-memory.json)
lib/scout.js     disposable scouts: real Sprite clones via sprite-env + grants
                 (simulated automatically when running locally)
lib/voice.js     Deepgram Flux TTS via the connector gateway
                 (flux-bianca-pt / flux-sienna-en, cache per language)
lib/i18n.js      backend EN/PT dictionary (rules, scout, brain, errors)
lib/brain.js     Gemini second opinion via the connector gateway (rules
                 sovereign: model only raises suspicion, capped; opinions
                 cached by text hash in data/brain-cache/)
lib/store.js     JSON persistence: XP, belts, lessons, scam log
lib/lessons.js   rotating daily lessons
lib/inbox.js     fictional demo message feed
lib/rate-limit.js  per-IP abuse limits on credit-burning endpoints
                   (analyze/speak: 60 per 10 min per IP, generous for
                   judges, tight enough to protect demo credit)
```

API: `GET /api/health`, `GET /api/state?lang=en|pt`,
`POST /api/lesson/complete {lang}`, `POST /api/inbox/next {lang}`,
`POST /api/analyze {text, channel, lang}` (includes the scout's steps +
real findings when a link is inspected, all in the requested language),
and `POST /api/speak {text, lang}` → `audio/mpeg` (Deepgram via connector gateway;
MP3 cached on disk by language+text hash and the daily lesson prewarmed
in both languages at server
start, since generation takes ~7-9s; 502 with a clear error when the
gateway is unreachable, so the UI falls back to the browser voice).

### How the disposable scout works

From inside her Sprite, Sensei drives `sprite-env`:

```bash
sprite-env sprite create '{"name":"batedor-<random>","labels":["scout"],"start":true}'
sprite-env sprite exec batedor-<random> -- python3 -c <inspect-script> <url>
sprite-env sprite destroy batedor-<random>
```

Service grants (`sprite.create` / `sprite.exec` / `sprite.destroy`)
authorize her only over Sprites labeled `scout`. The inspection is
read-only: GET via curl, max 3 redirects, time/size caps, never submits a
form. URLs are validated before spawning (public http/https only — no
localhost, private/link-local/metadata IPs, credentials, or odd ports),
and every redirect hop + DNS answer is re-validated inside the scout.
The scout is destroyed in a `finally` block, and the code refuses to
destroy anything not named `batedor-*`.

## Publishing on a Sprite

The app is a single HTTP service on port **8080**, so on a Sprite it runs as
a managed service and gets its public `*.sprites.app` URL:

```bash
# inside the Sprite (after flyctl login / sprite creation)
git clone <this-repo> && cd seiza-sensei
node server.js        # listens on 8080; register as a Sprite service
```

`data/state.json` lives on the Sprite's persistent disk, so lessons, belts
and the scam log survive sleeps and restarts.

## Connectors: done and roadmap

**Done:**
- **Deepgram (partner connector):** text-to-speech verdicts and lessons in
  pt-BR (`flux-bianca-pt`) via `POST /api/speak`; key held by the gateway.
- **Google Gemini (model connector):** second opinion on ambiguous
  messages (`gemini-3.5-flash-lite`, override with `GEMINI_MODEL`; connection
  discovered via `sprite-env connectors find`, override with
  `GEMINI_CONNECTION_ID`/`GEMINI_PROVIDER`). Rules keep the verdict; the
  model only raises suspicion, capped, and explains in plain language
  (Portuguese or English, matching the UI).
- **Disposable scouts:** real `batedor-*` Sprite clones via `sprite-env`
  and label-scoped service grants (see above).

**Roadmap:**
1. **Deepgram speech-to-text:** dad asks questions by voice.
2. **Brain answers lesson questions:** dad asks, Sensei answers — same
   connector, same quarantine rules.
3. **Real inbox, with consent:** email through a connector; WhatsApp/SMS via
   an Android notification-listener app on dad's phone that forwards only
   suspicious notifications. Personal WhatsApp has no official API, so we
   never automate his account or risk his number.
4. **Pinecone (partner connector):** scale today's on-disk scam memory
   (catalog + token-similarity over scams already seen) to vector search.

## Credits

Character art of Seiza Sensei by **@MorryEvans** (credited under each
image in the UI). Code is MIT-licensed (see `LICENSE`); the artwork
remains its author's.

## Privacy

The public demo uses **fictional data only**. No real messages, numbers, or
accounts. Anything real requires dad's explicit consent and stays on his
Sprite.
