# qordrz Voice POS

> Voice-first Point of Sale for Bharat's small businesses

**Build for Bharat Hackathon — Round 2 Submission**

qordrz Voice POS is a beta feature of [qordrz](https://qordrz.me) — a Commerce OS for physical businesses. It enables small shop owners across India to take orders using **voice commands in Hindi and English**, powered by AI.

## The Problem

70%+ of India's retail is unorganized — kirana stores, chai stalls, street food vendors. These businesses:
- Handle high footfall with minimal staff
- Operate in noisy environments with language diversity
- Cannot afford expensive POS hardware
- Lose revenue from slow manual order-taking

## Our Solution

**Voice-first ordering** that understands Hindi and English naturally:

> "दो चाय और एक समोसा" → 2x Masala Chai + 1x Samosa → Bill generated → UPI QR ready

### Key Features

- **Bilingual Voice Input** — Web Speech API with Hindi (`hi-IN`) and English (`en-IN`) support
- **AI-Powered NLP** — Claude AI parses spoken orders into structured items, handling Hindi numbers (ek, do, teen...), fuzzy matching, and mixed-language input
- **Touch + Voice POS** — Tap products from the grid or speak your order — both work together
- **Instant UPI QR** — Generate UPI payment QR codes for every order
- **Order Management** — Full order lifecycle: Pending → Confirmed → Preparing → Ready → Completed
- **Business Analytics** — Today's revenue, order count, top products, average order value
- **100% Browser-Based** — No app install needed, works on any smartphone with Chrome

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Voice | Web Speech API (browser-native) |
| AI/NLP | Anthropic Claude API |
| Database | PostgreSQL + Prisma ORM |
| Payments | UPI QR Code generation |
| Deployment | Docker + docker-compose |

## Architecture

```
┌─────────────────────────────────────────────┐
│                 Browser                      │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐ │
│  │  Voice    │  │ Product  │  │   Cart    │ │
│  │  Input    │  │  Grid    │  │ + Receipt │ │
│  └────┬─────┘  └──────────┘  └─────┬─────┘ │
│       │                              │       │
│       ▼                              ▼       │
│  Web Speech API              /api/orders     │
│       │                              │       │
│       ▼                              ▼       │
│  /api/parse-voice            PostgreSQL      │
│       │                                      │
│       ▼                                      │
│  Claude AI (NLP)                             │
└─────────────────────────────────────────────┘
```

## Quick Start

### Option 1: Docker (Recommended)

```bash
# Clone the repo
git clone https://github.com/ShivaGanesh1080-ops/voice-pos-bharat.git
cd voice-pos-bharat

# Set your Anthropic API key
echo "ANTHROPIC_API_KEY=sk-ant-your-key-here" > .env

# Start everything
docker-compose up --build

# Open http://localhost:3000
```

### Option 2: Local Development

```bash
# Clone and install
git clone https://github.com/ShivaGanesh1080-ops/voice-pos-bharat.git
cd voice-pos-bharat
npm install

# Set up environment
cp .env.example .env
# Edit .env with your DATABASE_URL and ANTHROPIC_API_KEY

# Push database schema
npx prisma db push

# Seed sample products
npx tsx prisma/seed.ts

# Start dev server
npm run dev

# Open http://localhost:3000
```

## Demo

### Voice ordering flow:
1. Select language (Hindi / English)
2. Tap the microphone button
3. Speak your order: "दो चाय और एक समोसा"
4. AI parses and adds items to cart
5. Review cart → Checkout
6. Generate UPI QR or pay cash

### Merchant flow:
1. Switch to Orders tab
2. See incoming orders in real-time
3. Confirm → Prepare → Ready → Complete
4. View analytics in Stats tab

## Product Catalog

Pre-loaded with 22 items across 4 categories:
- **Beverages**: Masala Chai, Coffee, Lassi, Buttermilk, Fresh Lime Soda
- **Snacks**: Samosa, Vada Pav, Pav Bhaji, Bread Pakora, Aloo Tikki
- **Main Course**: Chole Bhature, Rajma Chawal, Dal Makhani, Biryani, Thali
- **Desserts**: Gulab Jamun, Rasgulla, Kulfi, Jalebi

## Hindi Voice Commands Examples

| You say | AI understands |
|---------|---------------|
| "दो चाय" | 2x Masala Chai |
| "एक समोसा और एक कॉफी" | 1x Samosa + 1x Black Coffee |
| "तीन वड़ा पाव" | 3x Vada Pav |
| "पांच गुलाब जामुन" | 5x Gulab Jamun |
| "two chai and one samosa" | 2x Masala Chai + 1x Samosa |

## Money Handling

All monetary values stored as **integer paise** (1 rupee = 100 paise) to avoid floating-point errors. Display formatted as ₹XX.

## About qordrz

qordrz is a Commerce OS for physical businesses. Voice POS is one module in a larger platform that includes:
- QR-based digital ordering
- Online payments (Razorpay)
- Inventory management
- Customer management
- Business analytics
- Multi-staff support

**Production**: [qordrz.me](https://qordrz.me)

## Team

Built by **Shiva Ganesh** — full-stack developer, building qordrz as a solo founder.

## License

MIT
