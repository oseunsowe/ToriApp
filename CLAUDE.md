# TORIAPP — Claude Code Project Context

> Nigerian-First Messaging Super-App · Built by Synlix Tech Hub, Abuja 🇳🇬
> Last updated: April 2026

---

## What is Toriapp?

A WhatsApp-alternative built for Nigerians. "Tori" means "news/story" in Yoruba and Pidgin.

**Core differentiators:**
1. **Privacy-first** — E2E encryption, server never sees plaintext, 7-day account deletion
2. **Ajo/Esusu groups** — Digital rotating savings groups (our killer feature, unique globally)
3. **Tori Wallet** — In-chat payments, P2P money transfers in Naira (₦)
4. **My PADI AI** — Claude-powered assistant with Pidgin language support
5. **Pidgin-first UX** — Native speaker of Nigerian culture, not a translation

---

## Brand Identity (from assets/ folder — authoritative source)

### Colors (confirmed from `assets/Color_code.JPG`)
| Name | Hex | RGB | HSL |
|------|-----|-----|-----|
| Tori Green (Primary) | `#00C896` | 0, 200, 150 | 165°, 100%, 39% |
| Midnight (Background) | `#0D0D0D` | 13, 13, 13 | 0°, 0%, 5% |
| Pure White (Accent) | `#FFFFFF` | 255, 255, 255 | 0°, 0%, 100% |

### Logo (from `assets/Logo_config.JPG`)
- **Icon:** Green speech bubble with `#` symbol inside — the `#` shape encodes the Naira `₦` symbol as negative space ("Fintech Meets Messaging")
- **Wordmark:** "Tori" in white (bold) + "app" in Tori Green `#00C896`, single word "Toriapp"
- **Min icon size:** 24px | **Min full logo:** 32px
- **Clear space:** Equal to icon height on all sides

### Design Philosophy (from `assets/Design_philosphy.JPG`)
> "Clean & Flat — No gradients, shadows, or effects"
> "Nigerian First — ₦ symbol front and center"
> "Scalable — 12px to billboard"

**THIS IS LAW:** Do NOT add drop shadows, glows, or gradients to UI components. Use flat color + borders only. The TODO.md mentions glassmorphism — defer to the official brand assets. Brand assets win.

---

## Monorepo Structure

```
toriapp/
├── apps/
│   ├── api/          # Node.js 20 + Express + Socket.io + MySQL + Redis
│   └── mobile/       # React Native 0.74 + Expo SDK 51
├── packages/
│   ├── shared/       # Types, Zod schemas, utils (phone, money)
│   ├── ui/           # React Native component library (dark theme)
│   └── crypto/       # Client-side AES-256-GCM encryption (Phase 1 MVP)
├── turbo.json
├── package.json      # npm workspaces root
└── CLAUDE.md         # (this file)
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| API runtime | Node.js 20 LTS |
| API framework | Express 4 + Socket.io 4.7 |
| Database | MySQL 8.0 (XAMPP on dev, DigitalOcean MySQL on prod) |
| ORM | Drizzle ORM + drizzle-kit |
| Cache / Queue | Redis 7 + Bull/BullMQ |
| Auth | RS256 JWT (15min access, 30-day refresh), OTP via Termii SMS |
| Validation | Zod (shared schemas in `packages/shared`) |
| Mobile | React Native 0.74 + Expo SDK 51 |
| State | Zustand |
| Navigation | Expo Router v3 |
| Crypto | AES-256-GCM (MVP) → Signal Protocol (Phase 2) |
| Media | Cloudinary + sharp.js |
| CI | GitHub Actions |
| Testing | Vitest (API), Jest + jest-expo (mobile) |

---

## Critical Rules (Non-Negotiable)

### Security
- **NEVER store plaintext messages** — server only stores ciphertext blobs
- **NEVER store raw phone numbers** — always SHA-256 hash before storing
- **NEVER use floats for money** — always store in KOBO (integer). 1 NGN = 100 KOBO
- **NEVER use HS256 JWT** — always RS256 signing
- **ALWAYS mask phone numbers in logs**: `+234801***4567`
- OTP comparisons must use constant-time comparison (prevent timing attacks)
- Rate limit OTP requests: max 3 requests per 10 minutes per IP

### API Response Format
Always use this exact shape — no exceptions:
```typescript
{
  success: boolean;
  data?: T;
  error?: { code: string; message: string; details?: unknown };
  meta?: { page?: number; limit?: number; total?: number; cursor?: string };
}
```

### Money Handling
```typescript
// WRONG — never do this
const balance = 5000.50; // NGN as float

// RIGHT — always kobo integers
const balanceKobo = 500050; // 5000 NGN and 50 kobo
import { ngnToKobo, formatAmount } from '@toriapp/shared';
```

### Phone Numbers
```typescript
// WRONG — never store raw phone
await db.insert(users).values({ phone: '+2348012345678' });

// RIGHT — hash before storage
const phoneHash = await hashPhone(rawPhone);
const phoneMasked = maskPhone(rawPhone);
await db.insert(users).values({ phoneHash, phoneMasked });
```

---

## Database (MySQL 8.0)

**Connection:** XAMPP MySQL on `localhost:3306`, DB = `toriapp_dev`

**Schema location:** `apps/api/src/db/schema/`

**Drizzle commands:**
```bash
cd apps/api
npm run db:generate   # Generate migration files
npm run db:push       # Apply to DB
npm run db:studio     # Open Drizzle Studio
```

**Key tables:** users, messages, conversations, conversation_members, wallets, transactions, ajo_groups, user_sessions, status_posts

---

## Environment Variables

Copy `.env.example` → `.env` in `apps/api/`. Never commit `.env`.

Required vars: `DATABASE_URL`, `REDIS_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `TERMII_API_KEY`, `CLOUDINARY_*`, `ANTHROPIC_API_KEY`

---

## Development

```bash
# Start everything
npm run dev

# API only (port 3001)
npm run dev:api

# Mobile (Expo)
npm run dev:mobile
```

---

## Phases

| Phase | Scope | Status |
|-------|-------|--------|
| 0 | Foundation (monorepo, DB, auth scaffolding) | 🟡 In Progress |
| 1 | Core MVP (chat, E2E crypto, media) | ⬜ Pending |
| 2 | Tori Wallet (P2P payments) | ⬜ Pending |
| 3 | My PADI AI (Claude API integration) | ⬜ Pending |
| 4 | Ajo Groups (savings feature) | ⬜ Pending |
| 5 | Public Beta | ⬜ Pending |

---

## Nigerian Context Notes

- **Pidgin** ("PCM") is a valid language, not broken English — use it proudly in UI copy
- **Ajo/Esusu** = rotating savings club (e.g., 10 people × ₦10,000/month, each person gets ₦100,000 once)
- **"Tori"** = news/story in Yoruba/Pidgin — hence "Toriapp" = story/messaging app
- **"PADI"** = friend in Pidgin — hence "My PADI" = your AI friend
- Currency always shown as ₦ (Naira). Store in KOBO.
- Default country code: +234 (Nigeria)

---

## Contact

- Company: Synlix Tech Hub, Abuja, Nigeria
- Email: info@econnectech.com.ng
