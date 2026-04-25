# PENDING_TODO.md — Toriapp
> WhatsApp alternative for Africans. Privacy-first. Communication-first.  
> Last updated: 2026-04-25 | Total pending: 483 tasks reorganised below

---

## PRODUCT VISION (READ FIRST)

Toriapp is a **communication-first** WhatsApp alternative built for Africans.

- **Primary purpose:** Messaging, voice notes, calls, group chats
- **Key differentiator:** User-controlled privacy (delete messages from our servers permanently)
- **Secondary features:** In-chat payments, Group Piggy (Ajo), Wallet, Bill payments
- **Target market:** Nigeria first → West Africa → Pan-Africa
- **Languages:** English, Hausa, Yoruba, Igbo, Pidgin, Swahili (with real-time translation)

### Architecture decisions locked in
- Chat screen = clean, no payment stats visible
- Group Piggy = feature inside "Tori Groups" tab, NOT a standalone tab
- Wallet = Providus Bank virtual account (instant creation on signup)
- Identity verification = Everify (https://www.everify.com.ng/)
- Bill payments = Bills Point API
- OTP = Termii (pending approval, dev bypass active)

---

## SECTION 1 — USER AUTHENTICATION & IDENTITY (9 tasks)

### 1.1 Phone OTP Auth (Termii)
- [ ] Termii API approval — follow up and get keys
- [ ] Remove dev OTP bypass when Termii is live (`NODE_ENV=production`)
- [ ] Phone number format enforcer: strip leading `0`, prepend `234`, no `+`
- [ ] OTP resend with 60-second cooldown timer on screen
- [ ] OTP expiry handling — clear error message when code expires after 5 min

### 1.2 Identity Verification (Everify)
- [ ] Integrate Everify API (https://www.everify.com.ng/) for KYC
- [ ] NIN verification flow — user enters NIN, Everify confirms identity
- [ ] BVN verification flow — for wallet creation (Providus requirement)
- [ ] Store verification status on user profile: `unverified | pending | verified`
- [ ] Gate wallet creation behind `verified` status
- [ ] Gate Group Piggy participation behind `verified` status
- [ ] Show verification badge on user profile when verified

### 1.3 Profile Setup
- [ ] Username creation (unique, @handle style)
- [ ] Profile photo upload with compression (max 500KB stored)
- [ ] Bio field (max 150 characters)
- [ ] Privacy settings on profile: who can see phone number, last seen, profile photo
- [ ] "Delete my data from server" — full GDPR/NDPR compliant account deletion

---

## SECTION 2 — CHAT & MESSAGING (core feature) (28 tasks)

> The chat screen must be clean. No payment stats. No wallet balance. Strictly communication.

### 2.1 1-to-1 Messaging
- [ ] Text messages with Signal E2EE encryption
- [ ] Message status: pending → sent → delivered → read (with tick icons)
- [ ] Offline message queue — retry on reconnect with exponential backoff
- [ ] Message reactions (emoji reactions on long press)
- [ ] Reply-to message (thread quote in chat)
- [ ] Forward message to another chat
- [ ] Delete message — options: "delete for me" and "delete for everyone"
- [ ] **Delete from server** — user-controlled permanent deletion from Toriapp servers (key differentiator)
- [ ] Star/bookmark messages
- [ ] Search within a conversation

### 2.2 Media Sharing
- [ ] Image send with auto-compression (WebP, max 1MB)
- [ ] Video send (max 64MB, compressed)
- [ ] Document/file send (PDF, DOC, XLS — max 100MB)
- [ ] Image viewer with pinch-to-zoom
- [ ] Media gallery per conversation (all shared photos/videos in one place)

### 2.3 Voice Notes
- [ ] Record and send voice notes (hold-to-record, swipe to cancel)
- [ ] Playback with waveform visualiser and speed control (1x, 1.5x, 2x)
- [ ] **Real-time voice note translation** (key differentiator):
  - [ ] Sender records in English → recipient receives in Hausa
  - [ ] Sender records in Hausa → recipient receives in Yoruba
  - [ ] Support: English, Hausa, Yoruba, Igbo, Pidgin, Swahili, French
  - [ ] User sets preferred receive language in settings
  - [ ] Transcription shown below audio player
  - [ ] Integrate: Google Cloud Speech-to-Text + Translate API (or Africa's Talking)
- [ ] Voice note auto-transcription (text shown under audio bubble)

### 2.4 In-Chat Payments (clean, not cluttering chat UI)
- [ ] "Send Money" button — accessible via `+` attachment menu only (not visible in main chat)
- [ ] Send money flow: enter amount → confirm → sent as a special message bubble
- [ ] Payment bubble shows: amount, sender, status (pending/completed)
- [ ] Recipient gets push notification for received payment
- [ ] Payment powered by Providus wallet balance
- [ ] No wallet balance or payment stats shown in the main chat screen

### 2.5 Privacy Controls
- [ ] Last seen — off, contacts only, everyone
- [ ] Read receipts — toggle off (blue ticks disabled)
- [ ] Online status — hide from specific users
- [ ] Disappearing messages — set timer: 24h, 7 days, 90 days
- [ ] **Delete from our server** — per-message and per-conversation server wipe
- [ ] Screenshot detection notification (notify sender if recipient screenshots)
- [ ] Block user — block list management

### 2.6 Calls
- [ ] Voice call (1-to-1) — WebRTC over low bandwidth
- [ ] Video call (1-to-1)
- [ ] Call encryption (SRTP)
- [ ] Call history log
- [ ] Group voice call (up to 8 participants)

---

## SECTION 3 — GROUPS & TORI GROUPS (18 tasks)

### 3.1 Regular Groups
- [ ] Create group (name, photo, description)
- [ ] Add/remove members
- [ ] Admin controls: mute members, remove members, promote admins
- [ ] Group info screen: members list, shared media
- [ ] Group invite link (shareable URL)
- [ ] Group size: up to 1,024 members
- [ ] Mention members with @username
- [ ] Group announcements (admin-only broadcast)

### 3.2 Tori Groups tab
- [ ] "Tori Groups" tab shows: groups you are a member of
- [ ] Each group card shows: name, member count, last message preview
- [ ] Inside a group: Chat, Members, Media, and (if enabled) Group Piggy tabs

### 3.3 Group Piggy (Ajo) — feature inside Tori Groups, NOT a standalone tab
- [ ] Group admin can create a Group Piggy for their group
- [ ] Admin sets: contribution amount, frequency (weekly/monthly), number of slots, rotation order
- [ ] Members join the Group Piggy — slots are assigned
- [ ] **Automated disbursement:** when it's a member's turn, funds are automatically sent to their Providus wallet — no manual trigger
- [ ] **Automated reminders:** push notification + in-app notification 48h and 24h before contribution due
- [ ] **Automated updates:** notification to all members when a contribution is made or disbursement occurs
- [ ] Contribution status dashboard per member (paid / pending / overdue)
- [ ] Admin can see full Ajo ledger
- [ ] **Emergency withdrawal:**
  - [ ] Member submits emergency withdrawal request with reason
  - [ ] Admin reviews and approves or rejects (manual review in-app)
  - [ ] **Penalty fee** applied automatically on approval (e.g. 10% of remaining slots, configurable by admin)
  - [ ] Penalty fee distributed to remaining members OR held in Ajo pool (admin choice)
  - [ ] Member receives net amount after penalty deduction
  - [ ] All members notified of the withdrawal (anonymised: "A member has withdrawn")
- [ ] Ajo history — full transaction log downloadable as PDF

---

## SECTION 4 — WALLET & PAYMENTS (22 tasks)

### 4.1 Providus Bank Virtual Account (instant on signup)
- [ ] Integrate Providus Bank API
- [ ] On user signup + BVN verification: auto-create a Providus virtual account
- [ ] Virtual account number displayed in wallet screen
- [ ] User can deposit: bank transfer to their Providus account number
- [ ] User can withdraw: to any Nigerian bank account at will
- [ ] Real-time balance update via Providus webhook
- [ ] Transaction history (credits and debits)
- [ ] Account statement download (PDF, per date range)

### 4.2 In-App Wallet Features
- [ ] Wallet screen: balance, account number, bank name (Providus)
- [ ] Send money to Toriapp contacts (internal transfer, instant, no fee)
- [ ] Send money to external bank account (via Providus)
- [ ] Receive money from any Nigerian bank (via virtual account)
- [ ] Transaction PIN setup (4-digit PIN for all payments)
- [ ] Biometric auth for payments (fingerprint/Face ID)
- [ ] Daily transfer limit (configurable, default ₦500,000)

### 4.3 Bill Payments (Bills Point API)
- [ ] Integrate Bills Point API
- [ ] Airtime purchase (all Nigerian networks: MTN, Airtel, Glo, 9mobile)
- [ ] Data bundle purchase
- [ ] Electricity bill payment (prepaid and postpaid)
- [ ] Cable TV subscription (DSTV, GOtv, Startimes)
- [ ] Water bill payment
- [ ] Internet subscription
- [ ] Payment confirmation receipt (in-app + push notification)
- [ ] Bill payment history

### 4.4 Identity Verification Gate
- [ ] Wallet creation requires Everify BVN/NIN verification
- [ ] Unverified users see "Verify identity to unlock wallet" prompt
- [ ] Verified badge shown on wallet screen

---

## SECTION 5 — PRIVACY & DATA SOVEREIGNTY (10 tasks)

> This is a core differentiator. Users own their data.

- [ ] "Delete from server" button on every message (individual)
- [ ] "Delete conversation from server" — wipes entire conversation from Toriapp DB
- [ ] "Delete my account + all data" — full wipe: messages, media, profile, wallet history
- [ ] Data export — user can download all their data (NDPR compliance)
- [ ] End-to-end encryption indicator in chat header (padlock icon)
- [ ] Privacy settings screen with granular controls
- [ ] No ads — Toriapp products are ad-free (monetise via premium/wallet fees only)
- [ ] Data residency — Nigerian user data stored in Nigeria (compliance with NDPR)
- [ ] Transparency report — show users what data we hold and why
- [ ] Two-factor authentication option (TOTP authenticator app)

---

## SECTION 6 — NOTIFICATIONS (8 tasks)

- [ ] Push notifications via FCM (Android) and APNs (iOS)
- [ ] In-app notification centre
- [ ] Notification types: new message, missed call, payment received, Ajo reminder, Ajo disbursement
- [ ] Per-chat notification mute (mute individual chat or group)
- [ ] Do not disturb schedule (quiet hours)
- [ ] Ajo automated reminder: 48h before due → push + in-app
- [ ] Ajo automated disbursement notification → push to recipient + all group members
- [ ] Payment received notification with amount and sender name

---

## SECTION 7 — ONBOARDING & UX (9 tasks)

- [ ] Splash screen with Toriapp branding
- [ ] Onboarding slides (3 screens): what Toriapp is, privacy promise, wallet intro
- [ ] Phone number entry with Nigerian flag + country code default (+234)
- [ ] Profile setup wizard after OTP (photo, name, username)
- [ ] Wallet setup prompt after profile (optional, can skip)
- [ ] Identity verification prompt (can defer but required for wallet/Ajo)
- [ ] Empty state screens for: no chats, no groups, no transactions
- [ ] Dark mode (default) + light mode toggle
- [ ] Accessibility: font size scaling, high contrast mode

---

## SECTION 8 — TECHNICAL INFRASTRUCTURE (14 tasks)

### 8.1 Auth & Storage (in progress — see FIX_TODO.md)
- [ ] Fix `createStorageAdapter` crash in walletStore ← **DO FIRST**
- [ ] Fix auth hydration loop ← **DO SECOND**
- [ ] Replace all MMKV with AsyncStorage ← **DO THIRD**
- [ ] Termii live OTP (pending API approval)

### 8.2 Backend Services
- [ ] WebSocket gateway (Elixir/Phoenix or Socket.io) — real-time messaging
- [ ] Kafka message broker — partitioned by `chat_id`
- [ ] Cassandra — message history storage
- [ ] PostgreSQL — users, profiles, groups, wallet metadata
- [ ] Redis — sessions, presence, OTP (with in-memory fallback for dev)
- [ ] Object storage (Cloudflare R2) — media files
- [ ] FFmpeg worker — audio transcoding for voice note translation

### 8.3 Voice Note Translation Pipeline
- [ ] Google Cloud Speech-to-Text (or Africa's Talking ASR)
- [ ] Google Cloud Translate API for text translation
- [ ] Google Cloud Text-to-Speech for audio output in target language
- [ ] Language preference stored per user (default receive language)
- [ ] Async pipeline: original audio sent instantly, translated audio delivered within 5 seconds

### 8.4 DevOps
- [ ] CI/CD pipeline (GitHub Actions): test → build → deploy on merge to `main`
- [ ] Firebase App Distribution for Android APK beta distribution
- [ ] Environment separation: `.env.development`, `.env.production`
- [ ] Error monitoring (Sentry)
- [ ] API health monitoring (uptime alerts)

---

## SECTION 9 — COMPLIANCE & LEGAL (6 tasks)

- [ ] NDPR (Nigeria Data Protection Regulation) compliance audit
- [ ] Privacy policy written and linked in app
- [ ] Terms of service written and linked in app
- [ ] CBN regulatory review for wallet/payment features
- [ ] CAC business registration (if not done)
- [ ] FINTRAC/AML checks for wallet transactions above ₦1,000,000

---

## DEVELOPMENT PHASES

### Phase 0 — Fix Current Blockers (this week)
- [ ] Fix `createStorageAdapter` crash
- [ ] Fix auth hydration loop
- [ ] Replace MMKV with AsyncStorage everywhere
- [ ] Dev OTP bypass working (green box, copy & fill, auto-submit)
- [ ] App navigates to home screen after login
- [ ] Returning users skip auth on reopen

### Phase 1 — MVP Communication (Weeks 1–4)
- [ ] Clean chat screen (text, images, voice notes)
- [ ] 1-to-1 messaging with E2EE
- [ ] Group chats
- [ ] Push notifications
- [ ] User profiles with privacy controls
- [ ] "Delete from server" working
- [ ] Voice note send/receive
- [ ] APK shareable for beta testers

### Phase 2 — Wallet & Payments (Weeks 5–8)
- [ ] Everify KYC integration
- [ ] Providus virtual account creation
- [ ] Deposit and withdraw flow
- [ ] In-chat money send
- [ ] Transaction history
- [ ] Bills Point bill payment

### Phase 3 — Group Piggy & Translation (Weeks 9–14)
- [ ] Group Piggy (Ajo) inside Tori Groups
- [ ] Automated disbursement and reminders
- [ ] Emergency withdrawal with penalty
- [ ] Voice note real-time translation (EN → HA, YO, IG, Pidgin)
- [ ] Language preference settings

### Phase 4 — Scale & Polish (Weeks 15–24)
- [ ] Termii live OTP (replace dev bypass)
- [ ] Edge PoPs in Lagos, Nairobi, Accra
- [ ] USSD fallback for 2G users
- [ ] iOS TestFlight release
- [ ] Full NDPR compliance audit
- [ ] Performance optimisation (< 5MB APK, < 200ms message delivery on 3G)

---

## SUCCESS METRICS (by end of Phase 4)

| Metric | Target |
|--------|--------|
| Beta users (Nigeria) | 10,000 |
| Message delivery time (3G) | < 200ms |
| App install size | < 5MB |
| Uptime SLA | 99.9% |
| Voice note translation latency | < 5 seconds |
| Wallet activation rate | > 40% of verified users |
| Ajo groups created | > 500 |
| NPS score | > 60 |

---

## ITEMS REMOVED FROM OLD TODO.md (not relevant to Toriapp)

The original TODO.md contained tasks for a **food delivery / e-commerce app** (product catalog, shopping cart, Paystack checkout, loyalty points, order tracking, admin panel for orders). These have been **removed entirely** as they are not part of Toriapp's product scope.

If a separate commerce product is planned, create a new `COMMERCE_TODO.md` for those 200+ tasks.

---

## QUICK REFERENCE — KEY INTEGRATIONS

| Service | Purpose | Status |
|---------|---------|--------|
| Termii | Phone OTP SMS | ⏳ Pending approval |
| Everify (everify.com.ng) | NIN/BVN identity verification | ❌ Not started |
| Providus Bank API | Virtual account + wallet | ❌ Not started |
| Bills Point API | Airtime, data, bills | ❌ Not started |
| Google Cloud Speech | Voice note transcription | ❌ Not started |
| Google Cloud Translate | Voice note translation | ❌ Not started |
| Google Cloud TTS | Translated audio output | ❌ Not started |
| FCM / APNs | Push notifications | ⏳ Partial |
| Cloudflare R2 | Media object storage | ❌ Not started |
| Sentry | Error monitoring | ❌ Not started |
| Firebase App Distribution | APK beta distribution | ❌ Not started |
