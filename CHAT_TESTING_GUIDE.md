# Chat & Messaging Testing Guide

## Status: Ready for Testing ✅

The Chat & Messaging system is **85% complete** and ready for end-to-end testing. Here's what's built and what you need to do to verify it works.

---

## Quick Start

### 1. Ensure Environment Variables Are Set

**API (.env in apps/api/)**
```bash
NODE_ENV=development
PORT=3001
DATABASE_URL=mysql://root:@localhost:3306/toriapp_dev
REDIS_URL=redis://localhost:6379
JWT_PRIVATE_KEY=<your-base64-encoded-private-key>
JWT_PUBLIC_KEY=<your-base64-encoded-public-key>
CLOUDINARY_CLOUD_NAME=<your-cloud-name>
CLOUDINARY_API_KEY=<your-api-key>
CLOUDINARY_API_SECRET=<your-api-secret>
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8081
```

**Mobile (.env in apps/mobile/)**
```bash
EXPO_PUBLIC_API_URL=http://192.168.18.2:3001
```

### 2. Start the Dev Environment

```bash
# Terminal 1: Start API
cd apps/api
npm run dev

# Expected: [Toriapp API] Server running on port 3001

# Terminal 2: Start Mobile (in apps/mobile/)
npm run dev
# or
npx expo start
```

### 3. Create Two Test Users

```bash
# User A: Phone +2348095577705 (or any valid Nigerian number)
# User B: Phone +2349012345678
# (OTP will show in green dev box - just tap "Copy & Fill")
```

---

## Test Scenarios (In Order)

### ✅ PASS CRITERIA: All tests complete without errors

#### Test 1: Send Text Message (5 min)

**Flow:**
1. Login as User A
2. Go to Chats tab
3. Tap "+" → Create new conversation
4. Search for User B → Create
5. Type "Hello from User A" → Send
6. **Verify:**
   - [ ] Message appears with ⏳ status
   - [ ] Status changes to ✓ within 2 sec
   - [ ] Status changes to ✓✓ within 5 sec
   - [ ] Switch to User B → message received instantly
   - [ ] User B can read message
   - [ ] User A sees ✓✓ (read ticks) update when User B reads

**Expected Behavior:**
- Messages encrypted in transit
- Socket.io delivers < 500ms
- Status updates in real-time

---

#### Test 2: Voice Note Send/Receive (5 min)

**Flow:**
1. In conversation between A and B
2. Long-press the 🎤 mic button
3. Record: "This is a test voice note"
4. Release button
5. **Verify:**
   - [ ] Audio uploads to Cloudinary (watch network tab)
   - [ ] Message shows voice note bubble with waveform
   - [ ] Switch to User B → voice note appears
   - [ ] Tap play → audio plays with waveform animation
   - [ ] Speed controls (1x / 1.5x / 2x) work
   - [ ] Duration shown correctly

**Expected Behavior:**
- Upload should complete in < 3 seconds
- Cloudinary URL returned
- Metadata encrypted, audio URL is public (safe)

---

#### Test 3: Image Send/Receive (5 min)

**Flow:**
1. In conversation between A and B
2. Tap "+" button → Photos
3. Select an image
4. Preview shows → Send
5. **Verify:**
   - [ ] Image uploads (watch network tab for 100+ KB file)
   - [ ] Compressed to WebP format
   - [ ] Thumbnail displays in chat
   - [ ] Switch to User B → image received
   - [ ] Tap image → fullscreen viewer opens
   - [ ] Pinch to zoom works

**Expected Behavior:**
- Image auto-compressed to max 2048px, WebP Q85
- Upload < 2 seconds
- Dominant color extracted for placeholder

---

#### Test 4: Message Reactions (3 min)

**Flow:**
1. From User A: Long-press message from User B
2. Emoji picker appears
3. Tap 👍 emoji
4. **Verify:**
   - [ ] Emoji appears below message
   - [ ] Switch to User B → emoji appears instantly
   - [ ] Long-press same message, add 😂
   - [ ] Both emoji show with counts (if same emoji, count increases)

**Expected Behavior:**
- Reactions broadcast via socket.io instantly
- Aggregation works (multiple same emoji shown with count)

---

#### Test 5: Delete Message - "For Me" (3 min)

**Flow:**
1. From User A: Send "Delete me"
2. Long-press message → "Delete for me"
3. **Verify:**
   - [ ] Message disappears from User A's view
   - [ ] Switch to User B → message still visible (not deleted)
   - [ ] User A refreshes app → message still hidden
   - [ ] Socket event shows message as "deletedForMe: true"

**Expected Behavior:**
- Local deletion, other users unaffected
- Persists on app reload (AsyncStorage)

---

#### Test 6: Delete Message - "For Everyone" (3 min)

**Flow:**
1. From User A: Send "Delete everyone"
2. Long-press message → "Delete for everyone"
3. **Verify:**
   - [ ] Message shows "🚫 Message deleted" on User A's device
   - [ ] Switch to User B → also shows "🚫 Message deleted"
   - [ ] Both users see update < 500ms (socket.io broadcast)
   - [ ] Refresh app → deletion persists

**Expected Behavior:**
- Broadcast update to all conversation members
- Message content replaced with deleted marker
- Cannot be undone

---

#### Test 7: Offline Queue & Auto-Retry (5 min)

**Flow:**
1. From User A in chat with User B
2. Disable WiFi/mobile data
3. Send message "Offline message"
4. **Verify:**
   - [ ] Message shows ⏳ or ⚠️ status (pending/failed)
   - [ ] Message stays in queue locally
   - [ ] Re-enable network
   - [ ] Message automatically retries
   - [ ] Status updates: ⏳ → ✓ → ✓✓
   - [ ] Message arrives on User B's device

**Expected Behavior:**
- Offline queue persists in AsyncStorage
- Max 5 retry attempts with exponential backoff
- User B receives message even if was offline

---

#### Test 8: Forward Message (3 min)

**Flow:**
1. Create 3 conversations (User A with B, C, D)
2. Send message in A-B chat
3. Long-press message → "Forward"
4. Select conversations with C and D
5. **Verify:**
   - [ ] Message appears in A-C chat
   - [ ] Message appears in A-D chat
   - [ ] Timestamp is new (not original)
   - [ ] Sender shows as User A in all chats

**Expected Behavior:**
- Max 5 destinations enforced
- Exact message content copied
- Creates new message in each conversation

---

#### Test 9: Typing Indicator (2 min)

**Flow:**
1. From User A: Start typing in input field
2. **Verify:**
   - [ ] Switch to User B → "typing..." appears below chat
   - [ ] User A finishes typing → "typing..." disappears after 2s
   - [ ] Typing indicator debounced (not sent for every keystroke)

**Expected Behavior:**
- Emitted on first keystroke
- Debounced 2 seconds
- Socket broadcast to conversation

---

#### Test 10: Last Seen / Online Status (2 min)

**Flow:**
1. User B goes offline (kill app or disable network)
2. **Verify:**
   - [ ] User A sees "last seen 2 minutes ago" in header
   - [ ] User B comes online → shows "● online now"
   - [ ] Status updates in real-time

**Expected Behavior:**
- Heartbeat every 30s via socket (expires in 35s if no heartbeat)
- Last seen timestamp persisted in Redis

---

## Encryption Verification

To verify E2EE is working:

1. Open DevTools Network tab
2. Send message
3. Look for `socket.emit('message:send', ...)`
4. **Verify in browser console:**
   ```javascript
   // Message in DB should be ciphertext, not plaintext
   // Check: SELECT ciphertext FROM messages LIMIT 1;
   // Should NOT show original text like "Hello"
   ```

---

## Common Issues & Debugging

### Issue: "API Timeout" or "Cannot Connect"
```bash
# Check API is running
curl http://192.168.18.2:3001/health

# Check port
lsof -i :3001

# Check CORS headers
curl -H "Origin: http://localhost:8081" http://192.168.18.2:3001/health
```

### Issue: "Upload Failed" (Image/Voice Note)
```bash
# Check Cloudinary env vars are set
echo $CLOUDINARY_CLOUD_NAME

# Check Cloudinary credentials
# https://cloudinary.com/console → Settings → API Keys
```

### Issue: "Cannot decrypt message"
```bash
# Check encryption keys are set
echo ${JWT_PRIVATE_KEY:0:20}...

# Verify keys are valid base64
echo $JWT_PRIVATE_KEY | base64 -d | openssl rsa -text -noout
```

### Issue: "Message doesn't deliver to other user"
```bash
# Check socket.io connection
# DevTools → Network → WS (WebSocket tab)
# Should see connection to /socket.io

# Check Redis connection (or in-memory fallback)
redis-cli PING  # Should return PONG
```

---

## Performance Targets

| Metric | Target | How to Measure |
|--------|--------|---|
| Message delivery | < 500ms | DevTools Network tab, socket events |
| Image upload | < 3s | Upload size / network speed |
| Voice note upload | < 5s | Depends on duration |
| Status update | < 1s | Watch ⏳ → ✓ transition |
| Read receipt | < 1s | Watch ✓ → ✓✓ transition |

---

## What to Report if Tests Fail

If a test fails, check:

1. **Console logs** (both API and mobile)
   ```
   [Socket] Connected: userId
   [Socket] message:send received
   [Cloudinary] Upload complete
   ```

2. **Network tab** (mobile DevTools)
   - Check response codes (should be 200/201)
   - Check payload sizes
   - Check latency

3. **Database** (check if message was persisted)
   ```sql
   SELECT id, senderId, conversationId, ciphertext, status FROM messages 
   ORDER BY createdAt DESC LIMIT 5;
   ```

4. **Redis** (check if presence is tracked)
   ```bash
   redis-cli KEYS "presence:*"
   redis-cli KEYS "last_seen:*"
   ```

---

## Success Checklist

- [ ] All 10 tests pass
- [ ] No console errors (API or mobile)
- [ ] Messages encrypted in transit (verify DB shows ciphertext)
- [ ] Socket.io delivery < 500ms
- [ ] Media uploads to Cloudinary successfully
- [ ] Offline queue works on app restart
- [ ] Typing indicators work
- [ ] Online/offline status updates

---

## Next Steps (Post-MVP)

Once testing is complete:

1. **Message Search** - Add search modal in chat screen
2. **Privacy Controls** - UI for last seen, read receipts, block user
3. **Disappearing Messages** - Set timer for auto-delete
4. **Voice Calls** - WebRTC implementation (Phase 2)
5. **Voice Note Translation** - Real-time translation (Phase 3)

---

## Contact

For issues or questions:
- Check API logs: `npm run dev:api 2>&1 | grep -i error`
- Check mobile logs: `npx expo start` (Expo shows logs in terminal)
- Check database: `mysql toriapp_dev`

Good luck! 🚀
