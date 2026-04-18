# TORIAPP — Comprehensive Build TODO

## Nigerian-First Messaging Super-App · Built by Synlix Tech Hub, Abuja 🇳🇬

### Senior Full-Stack Spec · React Native + Node.js + MySQL + Redis + Claude API

> Last updated: April 2026 | Stack: Node.js 20 · MySQL 8 · Redis 7 · React Native 0.74 · Expo SDK 51 · Claude API

---

## 📚 REFERENCE REPOS & DESIGN INSPIRATION

### 🎨 Figma Design References (Study Before Building)

| Resource                        | URL                                                  | What to Steal                         |
| ------------------------------- | ---------------------------------------------------- | ------------------------------------- |
| WhatsApp Chat UI 2025           | https://figma.com/community/file/1462688379607447469 | Chat bubble system, status indicators |
| WhatsApp UI/UX Redesign         | https://figma.com/community/file/1247546373491193125 | Enhanced accessibility patterns       |
| WhatsApp Screens 2025 + Meta AI | https://figma.com/community/file/1371557934947420911 | AI integration UX, color tokens       |
| WhatsApp Redesign Present       | https://figma.com/community/file/                    |
| 930303415274519527              | Clean aesthetic direction                            |
| Dribbble WhatsApp Redesigns     | https://dribbble.com/tags/whatsapp-redesign          | Motion, micro-interactions            |

### 🐙 GitHub Reference Repositories (Study Architecture)

| Repo                                    | URL                                                                                        | What to Learn                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------- |
| react-native-gifted-chat                | https://github.com/FaridSafi/react-native-gifted-chat                                      | Production chat UI components      |
| WhatsAppClone (React Native + Firebase) | https://github.com/jurmadani/WhatsAppClone                                                 | Full app architecture              |
| react-native-chat (Expo SDK 54)         | https://github.com/Ctere1/react-native-chat                                                | Soft delete, notification patterns |
| securechat (Socket.io + Redis)          | https://github.com/rajtatata/securechat                                                    | E2EE with Socket.io + Redis        |
| stream-chat-react-native                | https://github.com/GetStream/stream-chat-react-native                                      | Production-grade chat SDK patterns |
| E2E Encrypted Chat                      | https://github.com/sujitmeshram/E2E-Encrypted-Real-Time-Chat-App-using-React-and-Socket-IO | AES encryption flow                |

---

## 🎨 FIGMA PROMPTS — SCREEN-BY-SCREEN DESIGN BRIEF

> Copy each prompt directly into Figma AI, Figma's search bar, or pass to your designer.
> Design System: Dark-first (#0D0D0D base), Toriapp Green (#00C896 primary), white text.
> Font Stack: Syne (headings) + DM Sans (body) — both free on Google Fonts.

---

### PROMPT 01 — Splash & Onboarding

```
Design a 5-screen onboarding flow for TORIAPP, a Nigerian messaging super-app.

Screen 1 - Splash:
- Full dark background (#0D0D0D)
- Animated "Tori" wordmark fading in (Syne Bold, #FFFFFF) + "app" in green (#00C896)
- Naija flag emoji subtle watermark bottom-right
- Version number bottom-center in 10px gray

Screen 2 - Language Select:
- "Wetin language you want?" headline (Pidgin) / "Choose your language" (English)
- Toggle between EN / PCM (Pidgin) at top-right
- 5 language cards in a grid: English 🇬🇧, Pidgin 🇳🇬, Hausa ☪️, Yoruba 🟢, Igbo 🔵
- Each card: rounded 16px, dark surface (#1A1A1A), border on selected (#00C896)
- "Continue" CTA button, full-width, green fill

Screen 3 - Phone Number Entry:
- "+234" country code prefix selector with Nigerian flag
- Large phone input, dark surface card
- "We go send OTP to this number" subtitle in Pidgin
- 6-digit OTP screen follows: spaced boxes, timer countdown, "Resend" link
- Error state: red border + "Wrong OTP. Try again" in DM Sans

Screen 4 - Privacy Promise (CORE SELLING POINT):
- Full-screen with green gradient top accent
- Shield icon (animated on enter)
- Headline: "Your Tori, Your Data"
- 4 bullet points with checkmark icons:
  ✅ We cannot read your messages. Physically impossible.
  ✅ Delete any message, anytime, for everyone
  ✅ Delete your account completely in 7 days
  ✅ Zero ads. Zero data selling. Zero exceptions.
- "I Understand" green CTA

Screen 5 - Profile Setup:
- Avatar upload circle (tap to open camera/gallery)
- Display name field + username @handle field
- Language toggle (already pre-selected)
- "Let's Go!" CTA

Style: Glassmorphism cards on dark backgrounds. Micro-animations on every state change.
Toriapp green (#00C896) is the ONLY accent color. No purple, no blue.
```

---

### PROMPT 02 — Chat List (Home Screen)

```
Design the Toriapp Home / Chat List screen. Dark theme (#0D0D0D). Phone frame: 390x844.

TOP BAR:
- "Tori" (gray, Syne) + "app" (green #00C896) wordmark left-aligned
- Location pill: "📍 Abuja, Nigeria 🇳🇬" in 11px gray below wordmark
- Search icon (loupe) and kebab menu right-aligned
- No notification bell (keep it clean)

TORI WALLET STRIP (always visible, below top bar):
- Rounded card (#1A1A1A), 16px radius
- Left: "Tori Wallet" label (gray 11px) + "₦24,500" (Syne Bold 28px white) + "+₦2k today" green badge
- Right: Two buttons side by side:
  → "Send" button: dark outlined, icon (↑ arrow), 12px label
  → "Add" button: green fill #00C896, "+" icon, 12px label
- Card has subtle green glow on left edge (2px green border-left)

TORI STORIES ROW:
- Section label: "TORI (STORIES)" in green 10px uppercase tracked
- Horizontal scroll: Avatar circles 52px diameter
  → First: "My Tori" with dashed green border + plus icon (add story)
  → Others: solid green ring = new story, gray ring = seen
  → Names below each avatar in 10px DM Sans

FILTER TABS:
- Pill tabs: All · Unread (3) · Groups · Ajo 💰
- "All" selected = green fill white text; others = transparent gray text
- "Ajo" tab has money bag emoji — UNIQUE to Toriapp globally

CHAT LIST ITEMS:
Each row (72px height):
- Avatar left (44px circle) with online dot (green 10px) if active
- Name (DM Sans SemiBold 15px white) + timestamp right (gray 11px)
- Last message preview (DM Sans 13px gray, truncated 1 line)
- Unread badge: green circle with white count (top-right of avatar)
- Swipe-left reveals: Archive, Mute, Delete (red)
- Payment messages show "₦" prefix in green in preview

BOTTOM NAV:
5 tabs: Chats (bubble) · Groups (people) · [FAB center: compose ✏️ green circle] · Wallet (₦) · My PADI (robot 🤖)
Active tab: green icon + green 3px underline dot

Style note: Every list item should feel like premium dark glass. Subtle separator lines 0.5px #2A2A2A.
```

---

### PROMPT 03 — Conversation Screen

```
Design the Toriapp Conversation / Chat screen. Dark theme. Phone frame 390x844.

HEADER (56px height):
- Back arrow (←) left
- Avatar (36px) + Name (DM Sans SemiBold 15px) + "● online now" (green dot, 11px)
- Right icons: Phone call · Video · Kebab menu
- Green underline 1px at header bottom

MESSAGE AREA (scrollable):
Date separator: "Today, 9 April" — centered pill, dark gray surface, 11px gray text

INCOMING MESSAGES (left-aligned):
- Bubble: #1E1E1E dark surface, 16px radius (0 bottom-left)
- Text: DM Sans 14px white
- Timestamp: bottom-right of bubble, 10px gray
- Avatar shown only on first message in a group

OUTGOING MESSAGES (right-aligned):
- Bubble: green #00C896 fill, 16px radius (0 bottom-right)
- Text: DM Sans 14px #0D0D0D (dark on green)
- Checkmarks: single gray (sent) → double gray (delivered) → double green (read)

PAYMENT BUBBLE (distinct from messages):
- Card style, wider than regular bubble
- Header: "💸 MONEY SENT VIA TORI WALLET" — green caps 10px
- Amount: "₦5,000" — Syne Bold 28px white
- Note: "For: Last week's jollof rice debt 😂" gray 12px
- Footer: "✅ Delivered instantly" — green 11px
- Border: 1px green, background: #111 with green tint

VOICE NOTE BUBBLE:
- Play/pause button (green circle left)
- Waveform visualization (animated bars, green for played, gray for unplayed)
- Duration right: "0:08" gray 11px
- Scrub to seek on tap

AI SMART REPLY CHIPS (appear above keyboard after incoming message):
- Horizontal scroll of 3 chips: "Alright, see you! 👋" · "No problem 😊" · "₦ Send money"
- Chip style: dark pill #1E1E1E, 12px text, emoji prefix
- Third chip ALWAYS suggests payment action if money was mentioned
- My PADI bot icon (🤖 small) watermark on each chip

INPUT BAR (fixed bottom):
- Attachment icon (📎) left
- Text field: "Shele? Type your Tori..." placeholder (Pidgin), dark surface
- Emoji picker icon inside field right
- ₦ (Naira) button: green tinted circle — opens send money modal instantly
- Send button: green filled circle (arrow icon) — only appears when text is typed
- Voice note: hold microphone (replaces send when field empty)

BOTTOM SWIPE SHEET (₦ button):
- Amount input with Naira symbol
- Preset amounts: ₦500 ₦1,000 ₦2,000 ₦5,000
- Note field (optional)
- "Send Money" green CTA
- Face ID / fingerprint confirmation step

Micro-interactions: Bubble appears with slight scale-up spring. Ticks animate. Waveform pulses when recording.
```

---

### PROMPT 04 — My PADI AI Screen

```
Design the "My PADI" AI assistant screen. Dark theme. 390x844.

HEADER:
- Robot emoji 🤖 avatar (green glow ring)
- "My PADI" title Syne Bold 20px
- "Your AI Paddy from Toriapp" subtitle gray 12px
- Clear history button top-right (trash icon, subtle)

GREETING CARD (top of conversation):
- Full-width card, gradient (#0D0D0D → #001A12)
- "Wetin dey? 👋" Pidgin greeting
- Daily brief: wallet balance, unread count, Ajo due date
- Naira/USD rate strip: "₦1,600 = $1 today (CBN)"

CHAT INTERFACE (same bubble system as conversations):
- PADI messages: robot avatar, dark bubbles
- User messages: right-aligned green bubbles (same as main chat)
- Streaming response indicator: 3 animated dots

SUGGESTION CHIPS (above input, context-aware):
- "Check my wallet balance"
- "Draft a message to Amina"
- "When is my next Ajo?"
- "Translate this to Pidgin"

INPUT BAR:
- "Ask My PADI anything..." placeholder
- Microphone icon for voice input
- Send button (green)

PRIVACY NOTE (bottom, subtle):
- "🔒 Your chat with PADI is private. Clears every 24hrs." — 10px gray
```

---

### PROMPT 05 — Ajo Group Manager

```
Design the Ajo/Esusu Group Manager screen — Toriapp's KILLER FEATURE.

HEADER:
- "Ajo Groups 💰" title
- "Create Ajo" green CTA top-right
- Back arrow

AJO GROUP CARD (large, scrollable list):
Each card (#1A1A1A, 16px radius, green left border 3px):
- Group name + member count (e.g., "Wuse Market Women · 8 members")
- Contribution: "₦10,000/month"
- Progress bar: green fill showing rotation position (e.g., 3/8 members paid out)
- "Next Payout: Fatima — May 5" — green highlight
- "Your turn: August 2026" — gray
- Status badge: ACTIVE (green) / PAUSED (amber) / COMPLETED (gray)
- Tap to expand: see full rotation order, payment history, download records

CREATE AJO FLOW (bottom sheet → full screen):
Step 1: Group name + description
Step 2: Contribution amount (₦ input) + frequency (Weekly/Biweekly/Monthly)
Step 3: Invite members (from contacts)
Step 4: Set rotation order (drag to reorder list)
Step 5: Confirm + Lock — "Once started, rotation order is final"

CONTRIBUTION DUE REMINDER CARD (top of screen when due):
- Amber warning card
- "Your Ajo contribution is due in 3 days"
- "Auto-pay from Tori Wallet" toggle
- "Pay Now ₦10,000" green CTA

Style: Money feels SERIOUS here. Heavier typography. More whitespace. Trust signals everywhere.
```

---

### PROMPT 06 — Data Control / Privacy Center (UNIQUE SELLING POINT)

```
Design the "My Data" Privacy Center screen — Toriapp's boldest UX statement.

This screen is about RADICAL TRANSPARENCY and USER CONTROL.

HEADER:
- Shield icon with green glow 🛡️
- "My Data" title Syne Bold
- "You own everything here" subtitle green

PRIVACY SCORE CARD:
- Circular progress (like Apple Health rings)
- Center: "PROTECTED 🔒" green
- 3 rings: Messages encrypted · Data in Nigeria · No ads

DATA YOU CONTROL SECTION:
4 large action cards in a 2×2 grid:

Card 1 — "Download My Data":
- 📦 Download icon
- "Get everything PADI knows about you"
- "JSON + ZIP format"
- "Processing: 48 hours max"
- Green outlined CTA "Request Download"

Card 2 — "Delete My Messages":
- 🗑️ Trash icon
- "Delete for everyone, everywhere"
- Shows: "12,453 messages sent lifetime"
- Red outlined CTA "Select & Delete"

Card 3 — "Account Deletion":
- ❌ Close circle icon
- "Complete account wipe in 7 days"
- "Wallet balance returned first"
- Red fill CTA "Start Deletion" (requires PIN)

Card 4 — "Active Sessions":
- 📱 Device icon
- "2 devices logged in"
- "See all sessions →"
- Danger: "Remote logout any device"

WHAT PADI KNOWS (expandable accordion):
- ✅ Your phone number (hashed, never raw)
- ✅ Your username and display name
- ✅ Message timestamps (NOT content)
- ❌ Your message content (zero knowledge)
- ❌ Who you message (sealed sender)
- ❌ Your location
- ❌ Anything sold to advertisers (never)

DELETION CONFIRMATION MODAL (when tapping Account Deletion):
- Dark overlay
- "Are you sure? This cannot be undone."
- 7-day countdown explanation
- Wallet return confirmation
- Enter PIN → Face ID → Final red "DELETE MY ACCOUNT" button
- Green "Cancel, Keep My Account" below

Style: This screen should feel PREMIUM and SERIOUS. White icons on deep dark cards.
Green = safe. Red = irreversible. Amber = warning. Never hide the red buttons.
```

---

### PROMPT 07 — Tori Wallet Screen

```
Design the Tori Wallet full screen. Dark premium feel. 390x844.

BALANCE HERO (top 35% of screen):
- Dark card with green subtle gradient mesh background
- "Tori Wallet" label 12px gray
- Balance: "₦24,500" Syne Bold 40px white
- "+₦2,000 received today" green badge
- 2 CTA buttons: "↑ Send" (dark outline) · "+ Add Money" (green fill)
- Subtle green glow orb behind balance text

QUICK ACTIONS ROW (icon grid, 4 columns):
- Airtime 📱 · Data 🌐 · Electricity ⚡ · TV 📺
- Each: small icon + label below, dark rounded card

TRANSACTION HISTORY:
- Section: "Recent Transactions"
- Filter pills: All · Sent · Received · Bills
Each transaction row:
- Left: Category icon in colored circle (green=received, red=sent, blue=bill)
- Center: Description + contact name
- Right: Amount (green +₦ or red -₦) + date
- Swipe on item: View receipt, Report issue

SEND MONEY FLOW (bottom sheet):
Step 1: Search contacts / enter account number
Step 2: Enter amount (big Naira numpad)
Step 3: Add note (optional) "For: jollof rice 😂"
Step 4: Review summary card
Step 5: 6-digit PIN → biometric → "₦5,000 Sent! 🎉"
Step 6: Share receipt option

Style: This is a FINTECH screen. Build trust. Monospace font for amounts.
Receipt = shareable image card with Toriapp branding.
```

---

## 🏗️ PHASE 0 — FOUNDATION (Weeks 1–4)

### 0.1 Repository & Monorepo Setup

- [ ] Create GitHub org `synlix-toriapp`
- [ ] Create 3 repos: `toriapp-api`, `toriapp-mobile`, `toriapp-infra`
- [ ] Initialize Turborepo monorepo: `npx create-turbo@latest`
- [ ] Configure workspace packages: `apps/api`, `apps/mobile`, `packages/shared`, `packages/ui`, `packages/crypto`
- [ ] Set up `.gitignore` — exclude `.env`, `node_modules`, `*.log`, `android/`, `ios/`
- [ ] Configure GitHub branch protection: require PRs, no direct push to `main`
- [ ] Set up GitHub Actions CI (see 0.3)

### 0.2 Dev Environment

- [ ] Install Node.js 20 LTS via nvm: `nvm install 20 && nvm use 20`
- [ ] Install Claude Code CLI: `npm i -g @anthropic-ai/claude-code`
- [ ] Configure XAMPP: Enable MySQL 8.0, set root password, create `toriapp_dev` DB
- [ ] Install Redis: `sudo apt install redis-server && sudo service redis-server start`
- [ ] Install Expo CLI: `npm i -g expo-cli eas-cli`
- [ ] Configure `.claude/settings.json` (see PADI_ROADMAP reference)
- [ ] Write `CLAUDE.md` — project context file (update every sprint)
- [ ] Set up `.env.example` with ALL required env vars (never commit `.env`)
- [ ] Configure ESLint + Prettier + Husky pre-commit hooks
- [ ] Configure VS Code workspace settings + extensions: ESLint, Prettier, Expo Tools

### 0.3 CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
# Triggers: on every PR to main
# Jobs:
#   1. lint (ESLint)
#   2. typecheck (tsc --noEmit)
#   3. test (Vitest)
#   4. build-check (expo export)
# Auto-deploy to staging on merge to main
```

- [ ] Set up `ci.yml` workflow
- [ ] Configure environment secrets in GitHub: `ANTHROPIC_API_KEY`, `JWT_SECRET`, `DB_URL`
- [ ] Set up staging environment on DigitalOcean
- [ ] Configure auto-deploy: merge to `main` → deploy to staging

### 0.4 Legal & Compliance

- [ ] Register TORIAPP business name with CAC Nigeria
- [ ] Consult telecoms lawyer — NCC OTT messaging license requirements
- [ ] Research CBN PSSP/PTSP licensing (Phase 4 prep)
- [ ] Understand NDPC data protection obligations
- [ ] Draft Terms of Service + Privacy Policy (Nigerian law + GDPR-adjacent)
- [ ] Draft Privacy Policy IN PIDGIN (differentiator — nobody does this)
- [ ] Open Providus Bank or Wema Bank business account (fintech-friendly)
- [ ] Walk-in trademark search at NIPO Abuja — "TORIAPP" Class 38 + 42
- [ ] File trademark same day if clear (filing date = protection date)
- [ ] Appoint Data Protection Officer (DPO) — required by NDPC

### 0.5 Brand & Identity

- [ ] Lock design tokens in Figma: colors, typography, spacing, border-radius, shadows
- [ ] Design system tokens:
  ```
  --color-primary: #00C896        /* Toriapp Green */
  --color-bg: #0D0D0D             /* Deep black */
  --color-surface: #1A1A1A        /* Card background */
  --color-surface-2: #252525      /* Elevated surface */
  --color-text: #FFFFFF           /* Primary text */
  --color-text-muted: #9B9B9B     /* Secondary text */
  --color-danger: #FF4B4B         /* Delete/Error */
  --color-warning: #FFB74D        /* Caution */
  --font-display: 'Syne'          /* Headings */
  --font-body: 'DM Sans'          /* Body copy */
  --radius-card: 16px
  --radius-bubble: 18px
  ```
- [ ] Logo: "Tori" (gray) + "app" (green) wordmark — Syne Bold
- [ ] App icon: Abstract "T" mark with Nigerian green-white-green colors
- [ ] Secure domains: toriapp.ng, toriapp.com.ng
- [ ] Register @toriapp: X, Instagram, TikTok, LinkedIn, YouTube, GitHub
- [ ] Brand voice guide: English + Pidgin examples

### 0.6 Market Research

- [ ] 50 in-person interviews at Wuse Market (document verbatim)
- [ ] 20 interviews with Ajo/Esusu group coordinators in Abuja
- [ ] 100-person survey at UniAbuja on messaging pain points
- [ ] Analyse SoftTalk + Supfrica Play Store reviews — extract top 20 complaints
- [ ] Competitive feature matrix: Toriapp vs WhatsApp vs SoftTalk vs Telegram

---

## 🏗️ PHASE 1 — CORE MVP BUILD (Weeks 5–16)

### 1.1 Database Setup (MySQL 8.0)

**Install dependencies:**

```bash
cd apps/api
npm install drizzle-orm drizzle-kit mysql2
npm install -D @types/node
```

**Core tables to create (Drizzle migrations):**

- [ ] `users` table (see PADI_ROADMAP for full schema)
- [ ] `messages` table (ciphertext LONGBLOB — never plaintext)
- [ ] `conversations` table (direct/group/broadcast/ajo types)
- [ ] `conversation_members` table (with roles: super_admin/admin/member)
- [ ] `wallets` table (balance in KOBO — never floats)
- [ ] `transactions` table (full audit trail)
- [ ] `ajo_groups` table (with JSON rotation_order)
- [ ] `user_sessions` table (JWT refresh tokens, device tracking)
- [ ] `otps` table (hashed OTPs in Redis, NOT MySQL — 5min TTL)
- [ ] `blocked_users` table
- [ ] `message_reactions` table
- [ ] `status_posts` table (Tori Stories — 24hr expiry)
- [ ] `data_deletion_requests` table (7-day grace period tracking)
- [ ] `data_download_requests` table (GDPR/NDPC portability)

**Indexing strategy:**

```sql
-- Critical indexes for performance
INDEX idx_messages_conversation (conversation_id, created_at)
INDEX idx_messages_sender (sender_id)
INDEX idx_users_phone (phone) -- hashed
INDEX idx_users_username (username)
INDEX idx_transactions_reference (reference) -- UNIQUE
INDEX idx_sessions_user (user_id, created_at)
```

**Drizzle Kit commands:**

```bash
# Generate migration
npx drizzle-kit generate:mysql

# Apply migration
npx drizzle-kit push:mysql

# Run on Claude Code:
claude "Generate Drizzle migration for all Toriapp tables following our schema spec"
```

### 1.2 Backend — Authentication Module (`/apps/api/src/modules/auth/`)

**Dependencies:**

```bash
npm install jsonwebtoken bcrypt zod express-rate-limit ioredis
npm install libphonenumber-js termii-sdk nodemailer speakeasy
npm install @types/jsonwebtoken @types/bcrypt -D
```

**Files to create:**

```
src/modules/auth/
├── auth.router.ts        # Express route definitions
├── auth.controller.ts    # Request handlers (thin layer)
├── auth.service.ts       # Business logic
├── auth.middleware.ts    # JWT verification middleware
├── auth.validators.ts    # Zod schemas
└── auth.test.ts          # Vitest tests
```

**Endpoints to implement:**

- [ ] `POST /auth/phone/request-otp` — Termii SMS, Redis store (hashed, 5min TTL), rate limit 3/10min
- [ ] `POST /auth/phone/verify-otp` — constant-time compare, single-use, create/return user
- [ ] `POST /auth/phone/change` — re-verify new number
- [ ] `POST /auth/email/register` — block disposable emails, bcrypt(12), send verify link
- [ ] `GET /auth/email/verify/:token` — JWT token, 24hr expiry
- [ ] `POST /auth/email/login` — 5 attempts max → 15min lockout (Redis)
- [ ] `POST /auth/email/forgot-password` — reset link, 1hr expiry
- [ ] `POST /auth/email/reset-password` — consume token, update hash
- [ ] `POST /auth/refresh` — rotate refresh token (30-day, RS256)
- [ ] `POST /auth/logout` — blacklist in Redis
- [ ] `POST /auth/logout-all` — invalidate all sessions
- [ ] `GET /auth/sessions` — list active devices
- [ ] `DELETE /auth/sessions/:id` — remote logout
- [ ] `POST /auth/setup-username` — regex `^[a-zA-Z][a-zA-Z0-9_]{2,29}$`

**Security requirements:**

- [ ] JWT: RS256 signing (NOT HS256), 15min access token, 30-day refresh
- [ ] Store refresh tokens in Redis with device fingerprint
- [ ] Mask phone numbers in ALL logs: `+234801***4567`
- [ ] Constant-time OTP comparison (prevent timing attacks)
- [ ] Login alert: push + email on new device sign-in
- [ ] 2FA: TOTP support via `speakeasy` (optional per user)

**Claude Code command:**

```bash
claude "Create Express auth router with phone OTP and email verification paths.
Use Zod for validation, Drizzle for DB, Termii for SMS, Nodemailer for email.
Follow { success, data, error, meta } response format. Include rate limiting.
RS256 JWT signing. Mask phone numbers in logs."
```

### 1.3 Backend — User Profile Module (`/apps/api/src/modules/users/`)

- [ ] `GET /users/me` — current user profile
- [ ] `PATCH /users/me` — update name, bio, language, avatar
- [ ] `POST /users/me/avatar` — Cloudinary upload, store URL
- [ ] `GET /users/:username` — public profile (privacy settings respected)
- [ ] `GET /users/search?q=` — search by username/name
- [ ] `POST /users/contacts/sync` — SHA-256 hash all numbers before sending, return only registered matches
- [ ] `POST /users/:id/block` — block user
- [ ] `DELETE /users/:id/block` — unblock
- [ ] `GET /users/blocked` — list blocked users

### 1.4 Backend — Messaging Core (`/apps/api/src/modules/messaging/`)

**Dependencies:**

```bash
npm install socket.io @socket.io/redis-adapter bull bullmq
npm install @signalapp/libsignal-client
```

**Socket.io Server setup:**

- [ ] JWT authentication middleware for socket connections
- [ ] Redis adapter for horizontal scaling (`@socket.io/redis-adapter`)
- [ ] Join user to all conversation rooms on connect
- [ ] Online presence tracking: `presence:{userId}` Redis key, 35s TTL, 30s heartbeat

**Events to implement:**

```typescript
// Client → Server
'message:send'; // Pre-encrypted payload from client
'message:delivered'; // Receipt acknowledgment
'message:read'; // Read receipt (debounce 500ms)
'typing:start'; // Never persisted to DB
'typing:stop';
'user:heartbeat'; // Keep-alive for presence

// Server → Client
'message:new';
'message:status'; // sent/delivered/read update
'typing:indicator';
'user:presence'; // online/offline
'payment:received'; // In-chat payment notification
```

**Message types (Zod schemas for each):**

- [ ] `text` — encrypted string, max 65,535 chars
- [ ] `image` — encrypted blob URL + dimensions + thumbnail
- [ ] `video` — encrypted URL + duration + thumbnail
- [ ] `audio` — encrypted URL + duration + waveform data (array of floats)
- [ ] `document` — encrypted URL + filename + mime + size
- [ ] `location` — encrypted lat/lng + label
- [ ] `payment` — transaction UUID reference only (amount lives in transactions table)
- [ ] `system` — unencrypted (user joined/left group)

**Message actions:**

- [ ] `DELETE /messages/:id/me` — soft delete for self (deleted_at)
- [ ] `DELETE /messages/:id/everyone` — emit delete event, wipe ciphertext blob
- [ ] `POST /messages/:id/react` — emoji reaction
- [ ] `DELETE /messages/:id/react` — remove reaction
- [ ] Forward: max 5 recipients per forward (anti-misinformation per Nigerian context)

**Offline queue (Redis):**

- [ ] Sorted set by timestamp: `offline_queue:{userId}`
- [ ] On reconnect: flush queue to client
- [ ] Max queue age: 30 days (privacy by design)

**Claude Code command:**

```bash
claude "Build Socket.io 4.7 server with Redis adapter for horizontal scaling.
Events: message:send, message:delivered, message:read, typing:start, typing:stop.
All message content arrives pre-encrypted from client. Server only stores ciphertext.
Include room management, JWT auth middleware, Bull queue for offline messages."
```

### 1.5 Backend — Groups Module

- [ ] Create group (name, avatar, description, type: group/broadcast)
- [ ] Add/remove members with role management (super_admin/admin/member)
- [ ] Group invite link generation (short URL with expiry)
- [ ] Group settings: who can send, who can add members
- [ ] Broadcast lists (one-to-many)
- [ ] Group announcements (pinned system messages)
- [ ] Leave group / remove member
- [ ] Max group size: 1,000 (MVP), 50,000 (v2)

### 1.6 Backend — Tori Stories (Status)

- [ ] Post text/image/video status
- [ ] 24-hour automatic expiry (cron job)
- [ ] View counter + seen-by list
- [ ] Reply to status → goes to private DM
- [ ] Privacy settings: everyone / contacts / custom list
- [ ] Story ordering: unseen first, then seen (sorted by latest)

### 1.7 Backend — Media Handling

**Dependencies:**

```bash
npm install cloudinary sharp multer
npm install -D @types/multer
```

- [ ] Image compression via `sharp.js` before Cloudinary upload
- [ ] Video: validate duration + size, generate thumbnail
- [ ] Voice notes: validate audio + extract waveform data for display
- [ ] Documents: PDF, DOCX, XLSX (max 100MB MVP)
- [ ] Auto-delete media option per conversation (configurable)
- [ ] Media gallery API per conversation

### 1.8 ⭐ DATA SOVEREIGNTY — Privacy & Deletion Module (NON-NEGOTIABLE)

> This is TORIAPP's #1 competitive differentiator. Build it in Week 5, not Week 16.

**Files:**

```
src/modules/privacy/
├── privacy.router.ts
├── privacy.service.ts
├── deletion.service.ts      # Account deletion cascade
├── export.service.ts        # Data portability
└── privacy.test.ts
```

**Endpoints:**

- [ ] `GET /privacy/summary` — what PADI stores about this user
- [ ] `GET /privacy/sessions` — active devices + last seen
- [ ] `DELETE /privacy/sessions/:id` — remote logout any device
- [ ] `POST /privacy/export` — trigger data export (48hr processing)
- [ ] `GET /privacy/export/status` — check export status
- [ ] `GET /privacy/export/download/:token` — download encrypted ZIP (24hr link)
- [ ] `POST /privacy/delete-account` — begin 7-day grace period
- [ ] `DELETE /privacy/delete-account/confirm` — permanent deletion (after grace period)
- [ ] `POST /privacy/delete-account/cancel` — cancel during grace period
- [ ] `DELETE /privacy/messages` — bulk delete messages (self/everyone)
- [ ] `GET /privacy/audit-log` — history of privacy settings changes

**Account deletion cascade (7-day grace period):**

```typescript
async function executeAccountDeletion(userId: string) {
  // Step 1: Return wallet balance to bank (MUST complete first)
  await walletService.returnBalanceToBank(userId);

  // Step 2: Delete all messages from server (24hr window)
  await messageService.deleteAllForUser(userId);

  // Step 3: Remove from all group memberships
  await groupService.removeFromAllGroups(userId);

  // Step 4: Delete media from Cloudinary/S3
  await mediaService.purgeAllUserMedia(userId);

  // Step 5: Wipe profile (name, photo, bio, username freed)
  await userService.anonymizeProfile(userId);

  // Step 6: Remove contact associations
  await contactService.removeAllAssociations(userId);

  // Step 7: Issue cryptographic deletion certificate
  const cert = await deletionService.issueCertificate(userId);

  // Step 8: Send confirmation SMS + email
  await notificationService.sendDeletionConfirmation(userId, cert);

  // Step 9: Mark username available for reuse after 90 days
  await userService.scheduleUsernameRelease(userId, '90d');
}
```

**Data export format:**

```json
{
  "export_version": "1.0",
  "user": { "username": "...", "created_at": "..." },
  "messages": [/* decrypted by user's key client-side */],
  "contacts": [...],
  "transactions": [...],
  "groups": [...],
  "privacy_audit_log": [...]
}
```

---

## 📱 PHASE 1B — MOBILE APP (React Native + Expo) (Weeks 5–16, Parallel)

### 1B.1 Project Setup

```bash
# Initialize Expo project
npx create-expo-app@latest toriapp-mobile --template blank-typescript
cd toriapp-mobile

# Install core dependencies
npx expo install expo-router expo-secure-store expo-local-authentication
npx expo install expo-image-picker expo-av expo-camera expo-document-picker
npx expo install expo-notifications expo-file-system expo-sharing

# UI & Navigation
npm install @shopify/flash-list react-native-reanimated react-native-gesture-handler
npm install react-native-safe-area-context react-native-screens
npm install nativewind tailwindcss

# State & Data
npm install zustand @tanstack/react-query axios
npm install react-native-mmkv  # Fast local storage (replaces AsyncStorage)

# Encryption
npm install @noble/curves @noble/ciphers @noble/hashes
npm install react-native-get-random-values  # Crypto polyfill

# Fonts (Syne + DM Sans from Google)
npx expo install @expo-google-fonts/syne @expo-google-fonts/dm-sans expo-font

# Real-time
npm install socket.io-client

# Media
npm install react-native-gifted-chat  # As reference / partial use
npm install react-native-audio-recorder-player  # Voice notes
npm install react-native-waveform  # Voice note waveform

# Nigerian specifics
npm install libphonenumber-js  # Phone validation incl. all NG carriers
```

### 1B.2 App Structure (Expo Router file-based routing)

```
apps/mobile/
├── app/
│   ├── (auth)/
│   │   ├── index.tsx          # Splash / language select
│   │   ├── phone.tsx          # Phone number entry
│   │   ├── otp.tsx            # OTP verification
│   │   ├── privacy.tsx        # Privacy promise screen
│   │   └── profile.tsx        # Profile setup
│   ├── (tabs)/
│   │   ├── _layout.tsx        # Bottom tab navigator
│   │   ├── chats/
│   │   │   ├── index.tsx      # Chat list
│   │   │   └── [id].tsx       # Conversation screen
│   │   ├── groups/
│   │   │   ├── index.tsx      # Groups list
│   │   │   └── [id].tsx       # Group conversation
│   │   ├── wallet/
│   │   │   ├── index.tsx      # Wallet home
│   │   │   ├── send.tsx       # Send money flow
│   │   │   └── history.tsx    # Transaction history
│   │   ├── padi/
│   │   │   └── index.tsx      # My PADI AI chat
│   │   └── ajo/
│   │       ├── index.tsx      # Ajo groups list
│   │       └── [id].tsx       # Ajo group detail
│   ├── settings/
│   │   ├── index.tsx
│   │   ├── privacy/
│   │   │   ├── index.tsx      # Privacy center (DATA CONTROL)
│   │   │   ├── sessions.tsx   # Active sessions
│   │   │   ├── export.tsx     # Download my data
│   │   │   └── delete.tsx     # Delete account flow
│   │   └── notifications.tsx
│   └── _layout.tsx            # Root layout
├── src/
│   ├── components/
│   │   ├── chat/
│   │   │   ├── MessageBubble.tsx
│   │   │   ├── PaymentBubble.tsx       # In-chat payment card
│   │   │   ├── VoiceNoteBubble.tsx     # Waveform player
│   │   │   ├── SmartReplyChips.tsx     # AI suggestions
│   │   │   └── MessageInput.tsx        # Input bar + ₦ button
│   │   ├── wallet/
│   │   │   ├── WalletStrip.tsx         # Always-visible balance card
│   │   │   ├── SendMoneySheet.tsx      # Bottom sheet for payments
│   │   │   └── TransactionRow.tsx
│   │   ├── ajo/
│   │   │   ├── AjoCard.tsx
│   │   │   └── AjoRotationList.tsx
│   │   ├── stories/
│   │   │   └── StoryRing.tsx           # Tori Stories circles
│   │   └── ui/
│   │       ├── Button.tsx
│   │       ├── Input.tsx
│   │       ├── Avatar.tsx
│   │       ├── Badge.tsx
│   │       └── Sheet.tsx               # Bottom sheet wrapper
│   ├── hooks/
│   │   ├── useSocket.ts               # Socket.io connection
│   │   ├── useEncryption.ts           # E2EE operations
│   │   ├── useMessages.ts             # Message CRUD + cache
│   │   ├── usePresence.ts             # Online/offline status
│   │   └── useBiometric.ts            # Face ID / fingerprint
│   ├── stores/
│   │   ├── authStore.ts               # User + JWT state (Zustand)
│   │   ├── chatStore.ts               # Messages + conversations
│   │   ├── walletStore.ts             # Balance + transactions
│   │   └── padiStore.ts               # AI conversation history
│   ├── services/
│   │   ├── api.ts                     # Axios instance + interceptors
│   │   ├── encryption.ts              # Signal Protocol wrapper
│   │   ├── keychain.ts                # Secure key storage
│   │   └── notifications.ts           # FCM handler
│   └── utils/
│       ├── formatNaira.ts             # ₦ formatting (kobo → naira)
│       ├── formatTime.ts              # Nigerian time (WAT)
│       ├── pidgin.ts                  # Pidgin phrase utilities
│       └── phone.ts                   # libphonenumber-js helpers
```

### 1B.3 Encryption Implementation

```typescript
// src/services/encryption.ts
// Uses @noble/curves (no native dependencies needed)
import { secp256k1 } from '@noble/curves/secp256k1';
import { gcm } from '@noble/ciphers/aes';
import { sha256 } from '@noble/hashes/sha256';
import { hkdf } from '@noble/hashes/hkdf';
import * as SecureStore from 'expo-secure-store';

// Key generation (on first install, private key NEVER leaves device)
export async function generateKeyPair() {
  const privateKey = secp256k1.utils.randomPrivateKey();
  const publicKey = secp256k1.getPublicKey(privateKey);

  // Store private key in iOS Secure Enclave / Android Keystore
  await SecureStore.setItemAsync('privateKey', Buffer.from(privateKey).toString('hex'), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

  // Only public key goes to server
  return { publicKey: Buffer.from(publicKey).toString('hex') };
}

// Encrypt message (before sending to server)
export async function encryptMessage(
  plaintext: string,
  recipientPublicKey: string
): Promise<{ ciphertext: string; iv: string }> {
  const privKey = await SecureStore.getItemAsync('privateKey');
  const recipPubKey = Buffer.from(recipientPublicKey, 'hex');

  // ECDH shared secret
  const sharedSecret = secp256k1.getSharedSecret(privKey, recipPubKey);
  const key = hkdf(sha256, sharedSecret, undefined, 'toriapp-v1', 32);

  // AES-256-GCM encryption
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = gcm(key, iv);
  const ciphertext = cipher.encrypt(new TextEncoder().encode(plaintext));

  return {
    ciphertext: Buffer.from(ciphertext).toString('base64'),
    iv: Buffer.from(iv).toString('base64'),
  };
}

// Decrypt message (only on recipient's device)
export async function decryptMessage(
  ciphertextB64: string,
  ivB64: string,
  senderPublicKey: string
): Promise<string> {
  const privKey = await SecureStore.getItemAsync('privateKey');
  const senderPubKey = Buffer.from(senderPublicKey, 'hex');

  const sharedSecret = secp256k1.getSharedSecret(privKey, senderPubKey);
  const key = hkdf(sha256, sharedSecret, undefined, 'toriapp-v1', 32);

  const iv = Buffer.from(ivB64, 'base64');
  const ciphertext = Buffer.from(ciphertextB64, 'base64');

  const cipher = gcm(key, iv);
  const plaintext = cipher.decrypt(ciphertext);

  return new TextDecoder().decode(plaintext);
}
```

### 1B.4 Key Screens Implementation

**Chat List Screen (chats/index.tsx):**

- [ ] Pull-to-refresh with Reanimated spring animation
- [ ] `@shopify/flash-list` for virtualized chat list (NOT FlatList — 10x faster)
- [ ] Tori Wallet Strip: always visible, animates on balance change
- [ ] Tori Stories horizontal scroll with seen/unseen ring state
- [ ] Filter tabs: All / Unread / Groups / Ajo (pill tabs with active state)
- [ ] Swipe-to-action on each chat row (Archive, Mute, Delete)
- [ ] Optimistic UI: mark as read before server confirms
- [ ] Search: debounced, searches across name + last message preview

**Conversation Screen ([id].tsx):**

- [ ] `FlashList` inverted for messages (newest at bottom)
- [ ] Message grouping (show avatar only on first message per sender cluster)
- [ ] In-chat payment bubble (distinct card UI — see PROMPT 03)
- [ ] Voice note recording: hold-to-record, release-to-send, slide-to-cancel
- [ ] Voice note playback: waveform visualization with scrubbing
- [ ] AI Smart Reply chips: appear after receiving a message, 3 options
- [ ] Quick-send ₦ button: opens `SendMoneySheet` bottom sheet
- [ ] Keyboard handling: `react-native-keyboard-controller` for smooth inset
- [ ] Disappearing messages countdown overlay
- [ ] Message reactions: long-press opens emoji picker

**Privacy Center (settings/privacy/index.tsx):**

- [ ] Privacy score visualization (3-ring circular progress)
- [ ] "Download My Data" flow with 48hr estimate
- [ ] "Delete My Messages" with multi-select
- [ ] "Delete Account" — requires 6-digit PIN + biometric confirmation
- [ ] Active sessions list with "Remote Logout" per device
- [ ] PADI data transparency accordion (what we store vs what we never see)
- [ ] Cryptographic deletion certificate download after account deletion

### 1B.5 Performance Standards (Non-Negotiable)

- [ ] App startup time: < 2 seconds cold start
- [ ] APK size: < 30MB (use Hermes engine, tree-shake aggressively)
- [ ] Message render: < 16ms per frame (60fps scroll)
- [ ] Image load: progressive (blur-hash placeholder → full image)
- [ ] Offline mode: full read access, queue outgoing messages
- [ ] Data saver mode: text-first, images load on demand

---

## 🤖 PHASE 3 — AI LAYER (Weeks 25–36)

### 3.1 My PADI AI Service

**Dependencies:**

```bash
npm install @anthropic-ai/sdk  # Official Anthropic SDK
```

**Implementation:**

```typescript
// src/services/ai/padi.service.ts
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Use claude-sonnet-4-6 (latest model)
const MODEL = 'claude-sonnet-4-6';

export async function padiChat(
  userId: string,
  message: string,
  history: Message[],
  userContext: UserContext
): Promise<ReadableStream> {
  const systemPrompt = `You are My PADI, the friendly AI assistant built into Toriapp — 
a Nigerian messaging super-app built in Abuja. 

User context:
- Name: ${userContext.displayName}
- Language preference: ${userContext.language} (respond in this language)
- Wallet balance: ₦${userContext.walletBalance / 100} (convert from kobo)
- Upcoming Ajo contribution: ${userContext.nextAjoDate || 'none scheduled'}

You can help with:
- Drafting messages in English or Nigerian Pidgin
- Explaining wallet transactions
- Setting Ajo reminders
- Translating between English, Pidgin, Hausa, Yoruba, Igbo
- Generating invoices from voice/text descriptions
- Answering questions about Toriapp features

Rules:
- Respond in ${userContext.language === 'pcm' ? 'Nigerian Pidgin' : 'English'} unless asked to translate
- NEVER ask for wallet PINs or passwords
- NEVER send money without explicit user action in the wallet UI
- Keep responses conversational and warm
- Use Nigerian cultural references naturally`;

  return client.messages.stream({
    model: MODEL,
    max_tokens: 1024,
    system: systemPrompt,
    messages: [
      ...history.slice(-10), // Last 10 turns only (cost control)
      { role: 'user', content: message },
    ],
  });
}
```

**API Endpoints:**

- [ ] `POST /ai/padi/chat` — SSE streaming response
- [ ] `GET /ai/padi/daily-brief` — 8am WAT cron: unread count, balance, Ajo due, ₦/$ rate
- [ ] `DELETE /ai/padi/history` — user-initiated history clear
- [ ] `POST /ai/smart-replies` — 3 context-aware suggestions (no raw message content)
- [ ] `POST /ai/translate` — English ↔ Pidgin, English ↔ Hausa (user-initiated only)
- [ ] `POST /ai/polish-text` — Pidgin text improvement (opt-in only)
- [ ] `POST /ai/check-tone` — "Does this sound rude?" (returns neutral/friendly/aggressive)
- [ ] `POST /ai/generate-invoice` — "Sold 3 bags rice ₦15k each" → PDF invoice
- [ ] `POST /ai/fraud-check` — payment risk scoring 0–100
- [ ] `POST /ai/moderate` — async content moderation for reported messages

**Rate limiting:**

```typescript
// Max 100 AI requests per user per day (Redis counter)
const key = `ai_limit:${userId}:${today}`;
const count = await redis.incr(key);
await redis.expire(key, 86400); // 24hrs
if (count > 100) throw new ToriError('TORI_AI_RATE_LIMIT');
```

**Cost tracking:**

```typescript
// Log token usage per user per feature
await analytics.track('ai_token_usage', {
  userId,
  feature,
  model: MODEL,
  inputTokens: response.usage.input_tokens,
  outputTokens: response.usage.output_tokens,
});
```

### 3.2 On-Device AI (Low Data Mode)

- [ ] TensorFlow Lite model for offline smart replies
- [ ] Model size target: < 5MB (quantized INT8)
- [ ] Trigger: network speed < 2G (via `@react-native-community/netinfo`)
- [ ] Fallback to server AI on WiFi/4G+

---

## 💰 PHASE 4 — MOBILE MONEY & AJO (Weeks 29–40)

### 4.1 Regulatory Groundwork

- [ ] Apply for CBN Payment Service Solution Provider (PSSP) license
- [ ] Partner with Providus / Wema / Sterling bank for wallet infrastructure
- [ ] Sign bank partnership agreement
- [ ] NDPC registration for financial data handling
- [ ] Legal review: Is digital Ajo a regulated financial product?

### 4.2 PADI Wallet Implementation

**Financial rules (NON-NEGOTIABLE):**

```typescript
// ALL amounts in kobo (integer) — NEVER floats
const amountKobo = Math.round(amountNaira * 100);

// Display: always format kobo → naira with commas
const formatNaira = (kobo: number): string => {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`;
};

// Never use: 0.1 + 0.2 !== 0.3 (floating point is FORBIDDEN for money)
```

**Endpoints:**

- [ ] `GET /wallet/balance` — current balance in kobo
- [ ] `POST /wallet/fund` — bank transfer / USSD / card webhook
- [ ] `POST /wallet/send` — P2P transfer (validate PIN, check fraud score)
- [ ] `POST /wallet/send-bank` — transfer to bank account number
- [ ] `POST /wallet/withdraw` — to user's bank account
- [ ] `GET /wallet/transactions` — paginated history with filters
- [ ] `POST /wallet/airtime` — buy airtime (MTN/Airtel/Glo/9Mobile)
- [ ] `POST /wallet/data` — buy data bundle
- [ ] `POST /wallet/electricity` — token purchase (AEDC/IKEDC/EKEDC)
- [ ] `POST /wallet/tv` — DSTV/GOtv/Startimes subscription

**Transaction idempotency:**

```typescript
// Every transaction has a unique client-generated reference
// Prevents double-charges on network retries
const reference = `TORI-${userId}-${Date.now()}-${randomBytes(4).toString('hex')}`;
```

### 4.3 In-Chat Payments

- [ ] "Send Money" button in every conversation header
- [ ] Payment request flow (request money from contact)
- [ ] Split bill: enter total, select members, auto-calculate shares
- [ ] Payment confirmation auto-sent as chat message (payment bubble)
- [ ] Receipt: shareable PNG image with Toriapp branding

### 4.4 Ajo/Esusu Manager

- [ ] Create Ajo group linked to a PADI community
- [ ] Set: contribution amount (₦), frequency, rotation order
- [ ] Auto-deduct from PADI wallet on contribution date
- [ ] Smart reminders: 7 days, 3 days, 1 day before due date
- [ ] Missed payment: grace period → notification → pause group
- [ ] Payout tracking: who has received, who is next
- [ ] Ajo records: downloadable PDF statement
- [ ] AI fraud scoring for members before joining a group
- [ ] Group savings variant: target-based, all save toward one goal

---

## 🚀 PHASE 5 — SCALE & SERIES A PREP (Weeks 37–52)

### Infrastructure

- [ ] Move to load-balanced cluster (DigitalOcean managed)
- [ ] CDN: Cloudflare + Nigerian edge node for media
- [ ] MySQL read replicas for query performance
- [ ] Redis cluster for HA message routing
- [ ] Message cold storage after 12 months (S3 Glacier)
- [ ] 99.9% uptime SLA
- [ ] Disaster recovery + backup plan (daily automated backups)
- [ ] Third-party security audit

### Product Expansion

- [ ] Launch Lagos (partner with Lagos Island market association)
- [ ] Launch Kano (Hausa UI prominently featured)
- [ ] USSD fallback \*920# for feature phone users
- [ ] PADI Web (browser version — Next.js)
- [ ] iOS App Store submission
- [ ] Android Play Store public launch
- [ ] Referral program: "Bring your person, earn ₦500"

### Series A Metrics to Hit

- [ ] 100,000 registered users
- [ ] 35,000+ monthly active users
- [ ] ₦500M+ processed through PADI Wallet
- [ ] 500+ active Ajo groups
- [ ] 5,000+ PADI Business subscribers
- [ ] Day-30 retention > 35%

---

## 🧪 TESTING STRATEGY

### Unit Tests (Vitest)

```bash
# Run all tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

**Test coverage requirements:**

- [ ] Auth service: 100% coverage (security-critical)
- [ ] Encryption utils: 100% coverage
- [ ] Wallet service: 100% coverage (financial-critical)
- [ ] Privacy/deletion service: 100% coverage
- [ ] All other services: > 80% coverage

**Key test cases to write:**

```typescript
// Auth service tests
describe('OTP Verification', () => {
  it('should verify valid OTP');
  it('should reject expired OTP (>5min)');
  it('should reject wrong OTP');
  it('should rate limit after 3 attempts in 10 minutes');
  it('should invalidate OTP after single use');
  it('should mask phone number in logs');
});

// Deletion service tests
describe('Account Deletion', () => {
  it('should return wallet balance before deletion');
  it('should delete all messages within 24 hours');
  it('should purge all media from Cloudinary');
  it('should issue cryptographic deletion certificate');
  it('should allow cancellation within 7-day grace period');
  it('should free username after 90 days');
});

// Wallet service tests
describe('Transactions', () => {
  it('should use kobo integers never floats');
  it('should be idempotent with same reference');
  it('should reject duplicate transactions');
  it('should freeze wallet on suspicious activity');
});
```

### API Tests (Supertest)

```typescript
// All endpoints tested with valid + invalid payloads
// Auth middleware tested on every protected route
// Rate limiting tested with rapid requests
```

### Mobile E2E (Detox)

```bash
# Install
npm install -D detox @types/detox

# Run on simulator
detox test --configuration ios.sim.debug
```

- [ ] Onboarding flow (language → phone → OTP → profile)
- [ ] Send a message end-to-end
- [ ] In-chat payment flow
- [ ] Account deletion flow (critical UX test)
- [ ] Ajo group creation + contribution

---

## 📋 SPRINT TEMPLATE (2-Week Sprints)

```markdown
## Sprint N — [Start Date] to [End Date]

### 🎯 Sprint Goal: [One sentence]

### 📌 Claude Code Sessions Planned

- [ ] Session 1: [Feature] — Est. 2hrs
  - Command: claude "[specific prompt]"
- [ ] Session 2: [Feature] — Est. 3hrs
  - Command: claude "[specific prompt]"

### 🚀 Deliverables

- [ ] PR #N — [description] (assigned: @dev)
- [ ] PR #N — [description] (assigned: @dev)

### ✅ Definition of Done

- [ ] TypeScript compiles with 0 errors (`tsc --noEmit`)
- [ ] All new endpoints have Zod validation
- [ ] Unit tests written and passing (Vitest)
- [ ] No message content logged ANYWHERE in the codebase
- [ ] API response format: `{ success, data, error, meta }`
- [ ] Amounts: only kobo integers, no floats
- [ ] CLAUDE.md updated with new context
- [ ] PR reviewed by at least 1 team member

### 🔒 Privacy Checklist (Every Sprint)

- [ ] No raw phone numbers stored (hashed only)
- [ ] No message content in logs
- [ ] No plaintext in DB (only encrypted blobs)
- [ ] No API keys in code (env vars only)
- [ ] NDPC compliance check
```

---

## 🔑 WHAT MAKES TORIAPP WIN

### The Cultural Moat (Cannot be copied by WhatsApp)

1. **"Tori" not "Status"** — our word, our culture
2. **Ajo/Esusu Manager** — digital informal finance, globally unique
3. **My PADI AI** — trained on Nigerian context, speaks Pidgin
4. **₦-first UX** — Naira is primary, not an afterthought
5. **"Shele?" input placeholder** — WhatsApp can't use Pidgin authentically

### The Trust Moat (Privacy as a Feature)

1. **Delete account in 7 days** — with cryptographic proof
2. **Privacy Promise screen** in onboarding (before WhatsApp asks for contacts)
3. **"What PADI knows about you"** — radical transparency
4. **Nigerian servers only** — data sovereignty for NDPC compliance
5. **Open-source encryption layer** — invite public audit

### The Network Moat (Community-First)

1. **Wuse Market pilot** — capture informal traders network
2. **UniAbuja pilot** — capture student network
3. **Ajo groups** = sticky financial relationships, impossible to leave
4. **PADI Business** — ₦2,500/month stickiness for small businesses

---

## 💡 CLAUDE CODE QUICK COMMANDS

```bash
# Start dev session
claude  # Opens interactive mode with CLAUDE.md context

# Backend: New endpoint
claude "Add POST /ajo/groups endpoint. Use Drizzle ORM, Zod validation.
Follow { success, data, error, meta } format. Include rate limiting."

# Mobile: New screen
claude "Build Ajo Group Detail screen in React Native using our design tokens.
Include: rotation progress, payment history, smart reminders. Dark theme."

# Database: New migration
claude "Write Drizzle migration to add data_deletion_requests table with:
userId, requestedAt, scheduledAt (7 days later), status enum, cancelledAt, completedAt, certificateHash"

# Tests: Coverage
claude "Write Vitest tests for deletion.service.ts. Cover: initiate deletion,
cancel in grace period, execute cascade, issue certificate, release username."

# Debug
claude --debug "Why is the Socket.io presence heartbeat not resetting the Redis TTL?"

# Review
claude review apps/api/src/modules/privacy/deletion.service.ts
```

---

## 🚀 PHASE 2 — Advanced Features (Post-MVP)

Phase 1 delivers: core messaging, E2EE, wallet basics, Ajo basics. Phase 2 adds rich media, groups, notifications, and read receipts.

### P2.1 — Push Notifications (PRIORITY 1: Critical)
**Why first:** Silent app is broken app. Users must get notified of messages when backgrounded.

**Implementation:**
- **API:** `POST /users/push-token` already exists; mobile calls via `notifications.ts`
- **Missing:** Server never sends pushes
- **Work:** 
  - In `apps/api/src/modules/messaging/socket.server.ts`: on `message:send` event, fetch recipient's `pushToken` from DB
  - If recipient offline or app backgrounded, call Expo Push API (`https://exp.host/--/api/v2/push/send`)
  - Include message preview, sender avatar, action buttons (reply inline)
- **Files to create/modify:**
  - `apps/api/src/services/notifications.ts` — Expo Push service wrapper
  - `apps/api/src/modules/messaging/socket.server.ts` — Hook notification send on message:send
  - `apps/mobile/src/services/notifications.ts` — Already written, keep calling `syncPushToken()` reliably

### P2.2 — Media Messages (PRIORITY 2: High)
**Why second:** ₦ conversations involve receipts, invoices, photos.

**Implementation:**
- **API:** `POST /media/upload` endpoint exists and is fully implemented
- **Missing:** Attach button (📎) in conversation screen has no handler
- **Work:**
  - Mobile: Attach button → `expo-image-picker` + `expo-document-picker`
  - Encrypt media URL → send as `type: 'image'` or `type: 'document'`
  - `MessageBubble` renders image previews (encrypted URL as `<Image>`) or document icons + filenames
  - Server: Store `type` on messages table (already exists)
- **Files to create/modify:**
  - `apps/mobile/app/(tabs)/chats/[id].tsx` — Wire attach button to pickers
  - `apps/mobile/src/components/chat/MessageBubble.tsx` — Render image/document types
  - `apps/api/src/db/schema/messages.ts` — Confirm `type` column (already there)

### P2.3 — Group Chat Creation (PRIORITY 3: High)
**Why third:** Groups/Ajo tabs filter for `type: 'group'` but no way to create one.

**Implementation:**
- **API:** `POST /messages/groups` endpoint exists and fully implemented
- **Missing:** No UI to create groups
- **Work:**
  - New screen: `app/(tabs)/chats/new-group.tsx`
  - Form: group name, description, avatar, add members (multi-select from contacts)
  - Route from `new.tsx`: add "Create Group" shortcut at top
  - Conversation `[id].tsx` needs to set `conversationType: 'group'` (currently hardcoded `'direct'`)
- **Files to create/modify:**
  - `apps/mobile/app/(tabs)/chats/new-group.tsx` — GROUP CREATION SCREEN (CREATE)
  - `apps/mobile/app/(tabs)/chats/new.tsx` — Add group creation shortcut
  - `apps/mobile/app/(tabs)/chats/[id].tsx` — Detect conversation type, set `conversationType` dynamically

### P2.4 — Story Posting (PRIORITY 4: Medium)
**Why fourth:** Stories row shows but no way to add your own.

**Implementation:**
- **API:** `POST /stories` endpoint exists
- **Missing:** UI to post text or image stories
- **Work:**
  - Tap "My Tori" in stories row → bottom sheet with options: camera, gallery, text
  - Text story: background color picker + text input → POST to `/stories` with `type: 'text'`
  - Image story: pick/shoot → upload to `/media/upload` → POST with media URL
  - Full-screen story viewer: `app/(tabs)/stories/[userId].tsx` — swipe between users' stories
- **Files to create/modify:**
  - `apps/mobile/app/(tabs)/stories/new.tsx` — STORY CREATION SCREEN (CREATE)
  - `apps/mobile/app/(tabs)/stories/[userId].tsx` — STORY VIEWER SCREEN (CREATE)
  - `apps/mobile/app/(tabs)/chats/index.tsx` — Wire "My Tori" tap to new.tsx

### P2.5 — Read Receipts / Unread Counts (PRIORITY 5: Medium)
**Why fifth:** Unread badge shows 0 permanently (known bug from Phase 1).

**Implementation:**
- **DB:** `conversation_members` needs `lastReadMessageId` column (Drizzle migration)
- **Socket:** `message:read` event persists to DB; updates `conversation_members.lastReadMessageId`
- **Calculation:** Unread count = messages AFTER `lastReadMessageId`
- **Work:**
  - Drizzle migration: add `lastReadMessageId` column
  - API: new endpoint `POST /messages/read` to mark messages as read
  - Socket: emit `message:read` event when user views a message
  - Mobile: auto-send read receipt when message scrolls into view
- **Files to create/modify:**
  - `apps/api/src/db/schema/conversation_members.ts` — Add column
  - `apps/api/src/modules/messaging/messages.router.ts` — Add read receipt endpoint
  - `apps/mobile/app/(tabs)/chats/[id].tsx` — Detect visible messages, emit read event

---

## 📊 BUDGET TRACKING

| Item                     | Est. ₦     | Est. $      | Status |
| ------------------------ | ---------- | ----------- | ------ |
| CAC Registration         | ₦50,000    | ~$30        | ⬜     |
| Legal consultation       | ₦300,000   | ~$185       | ⬜     |
| Domain + hosting (12mo)  | ₦400,000   | ~$250       | ⬜     |
| Termii SMS OTP (6mo)     | ₦200,000   | ~$125       | ⬜     |
| Cloudinary media         | ₦160,000   | ~$100       | ⬜     |
| Firebase (push notifs)   | Free       | —           | ⬜     |
| Claude API (AI)          | ₦320,000   | ~$200       | ⬜     |
| Design tools (Figma Pro) | ₦80,000    | ~$50        | ⬜     |
| Market research + pilots | ₦500,000   | ~$310       | ⬜     |
| Dev team (6 months)      | ₦6,000,000 | ~$3,700     | ⬜     |
| **TOTAL MVP**            | **~₦8M**   | **~$5,000** | ⬜     |

---

## ⚠️ RISK REGISTER

| Risk                     | Likelihood | Impact  | Mitigation                            |
| ------------------------ | ---------- | ------- | ------------------------------------- |
| CBN license delay        | High       | High    | Partner with licensed bank from Day 1 |
| Low retention            | Medium     | High    | Nail ONE community before expanding   |
| WhatsApp copies features | High       | Medium  | Cultural moat > feature moat          |
| Infrastructure downtime  | Medium     | High    | Multi-region, Redis failover          |
| AI API costs spiral      | Medium     | Medium  | On-device AI for common features      |
| Regulatory shutdown      | Low        | Extreme | NCC/NITDA relationship from Day 1     |
| Team key-person risk     | Medium     | High    | Document everything in CLAUDE.md      |
| Privacy breach           | Low        | Extreme | E2EE + zero-knowledge + public audit  |

---

## ⭐ NORTH STAR METRIC

**Daily Active Conversations** — the number of unique conversations with at least one message sent per day.

> Everything on this roadmap either increases this number or protects it.

---

_Last updated: April 2026 | Synlix Tech Hub, Abuja 🇳🇬_
_Product: Toriapp | Built with Claude Code_
_Classification: Internal Engineering Document — Confidential_
