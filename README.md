# qordrz Voice POS — Bharat's Multilingual Voice-First Point of Sale

**Speak your order in Hindi, Telugu, or English — AI builds the cart, handles edits/deletions, computes GST, and generates a live UPI QR receipt.**

Built for **Build for Bharat Hackathon (Scaler x Wispr Flow — Round 2)** under **Livelihoods & Small Business**, and integrated as the `voice-pos` beta module inside **[qordrz.me](https://qordrz.me)**.

---

## Why This Matters

Over 70% of India's retail happens at kirana shops, tea stalls, and neighbourhood eateries using noisy, fast-paced counter interactions across 22+ regional languages. Tapping through weighted SKUs like *Tata Salt 1kg* or *Milk Packet 500ml* during rush hours creates queues and mistakes.

qordrz Voice POS makes billing **voice-first, concurrent, and resilient**:
- **Concurrent Hot-Mic Queue:** Speak multiple items back-to-back without waiting between phrases; finalized clauses enqueue asynchronously while the mic stays live.
- **Trilingual Support:** Hindi (`हिं` + Hinglish), English (`EN`), and Telugu (`తె` + Tenglish), including native script transliteration and regional aliases (`పాలు`/`doodh` → Milk Packet, `ఉప్పు`/`namak` → Tata Salt).
- **Cart-Aware Edits & Checkout:** Say `"delete samosa"`, `"మిల్క్ ప్యాకెట్ తీసేయి"`, `"clear cart"`, `"bill upi"`, or `"cash"`.
- **Zero-Key Docker Mode:** Starts and works end-to-end with **no secret keys or `.env` file** using the built-in Offline Bharat Parser + Browser Speech API + interactive phrase simulator.

---

## Architecture & 3-Tier Resilience

```text
Spoken Input / Live Mic
   ├── Tier 1 (Keys set): Deepgram Nova-3 WebSocket (ephemeral JWT + SKU keyterms)
   │                      + Groq Llama 3.3 70B / Anthropic Claude JSON NLU
   └── Tier 2/Fallback (No keys / quota / outage):
       Continuous Web Speech API + Qordrz Offline Deterministic Bharat Parser (₹0 cost)
   ▼
PostgreSQL + Prisma (integer paise math) → Order State Machine + Dynamic UPI QR Receipt
```

If external voice or LLM APIs become costly or fail, the app shows a transparent status badge and degrades automatically to **Offline Bharat Parser + Browser Speech Mode** with zero downtime.

---

## Quick Start (One Command — No `.env` or Secret Keys Required)

```bash
git clone https://github.com/ShivaGanesh1080-ops/voice-pos-bharat.git
cd voice-pos-bharat
docker compose up --build
```

Open **[http://localhost:3000](http://localhost:3000)**:
- Fresh databases **auto-seed 24 Indian café & kirana products** automatically on startup.
- Works immediately without API keys (shows `Cloud AI keys not set — running Offline Bharat Parser + Browser Voice Mode`, while still speaking Telugu/Hindi/English confirmations via `/api/tts` + WebAudio chimes).
- Optional cloud keys (`DEEPGRAM_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`) can be set in `.env` (see `.env.example`) for real-time streaming WebSocket + LLM parsing.

### Environment Variables & API Keys

All variables are defined with placeholders in [`.env.example`](.env.example). **None of the AI keys are required to start or test the app with `docker compose up`.**

| Variable | Required | Default / Behavior When Unset | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Docker auto-sets | Set automatically in `docker-compose.yml` (`postgresql://postgres:postgres@db:5432/voicepos?schema=public`) | PostgreSQL connection string for Prisma |
| `DEEPGRAM_API_KEY` | No (Optional) | Degrades cleanly to Browser Web Speech API | Mints 30s ephemeral JWT for real-time Deepgram Nova-3 WebSocket STT |
| `GROQ_API_KEY` | No (Optional) | Falls back to Offline Bharat Parser (`voice-parser.ts`) | Llama 3.3 70B JSON NLU for noisy/complex utterances |
| `ANTHROPIC_API_KEY` | No (Optional) | Falls back to Offline Bharat Parser (`voice-parser.ts`) | Optional secondary NLU provider (`claude-sonnet-4-20250514`) |
| `NEXT_PUBLIC_APP_NAME` | No | `"qordrz Voice POS"` | Header / storefront display name |

### Local Development (Without Docker)

```bash
npm install
cp .env.example .env
# Ensure PostgreSQL is running and DATABASE_URL matches .env
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

---

## Voice Examples

| Language | Spoken Command | Result |
|---|---|---|
| Hindi / Hinglish | `"दो चाय और एक समोसा"` | `+2 Masala Chai, +1 Samosa` |
| Telugu / Tenglish | `"రెండు పాలు ఒక ఉప్పు"` | `+2 Milk Packet 500ml, +1 Tata Salt 1kg` |
| English + SKU Root | `"2 thums up 1 maggi"` | Matched cleanly without saying weights |
| Cart Edit | `"delete samosa"` / `"మిల్క్ ప్యాకెట్ తీసేయి"` | Removes item safely against active cart |
| Instant Billing | `"bill upi"` / `"cash"` | Places order & opens live UPI QR receipt |

---

## Tech Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Voice & NLU:** Deepgram Nova-3 (ephemeral JWT WebSocket), Groq `llama-3.3-70b-versatile` / Anthropic Claude, Qordrz Offline Bharat Parser (`voice-parser.ts`), Web Speech API, WebAudio chimes
- **Backend & DB:** Next.js Route Handlers, PostgreSQL, Prisma ORM (all money in integer paise)
- **Containers:** Multi-stage Docker + Compose

## Author

Built by **Akku Shiva Ganesh** — Solo founder building **[qordrz.me](https://qordrz.me)**.
