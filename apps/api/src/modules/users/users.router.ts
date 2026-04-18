import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../auth/auth.middleware';
import * as ctrl from './users.controller';

const router = Router();

// Avatar upload: memory storage, 5MB limit, images only
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed for avatar.'));
  },
});

// Contact sync: max 5 times per minute (prevents scraping)
const syncRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Slow down on contact sync.' } },
});

// All routes require authentication
router.use(requireAuth);

// My profile
router.get('/me', ctrl.getMe);
router.patch('/me', ctrl.updateMe);
router.post('/me/avatar', avatarUpload.single('avatar'), ctrl.uploadAvatar);

// Push token (call on login/app foreground; DELETE on logout)
router.post('/me/push-token', ctrl.savePushToken);
router.delete('/me/push-token', ctrl.deletePushToken);

// E2E encryption key
router.post('/me/public-key', ctrl.savePublicKey);
router.get('/:id/public-key', ctrl.getPublicKeyForUser);

// Contacts
router.post('/contacts/sync', syncRateLimit, ctrl.syncContacts);

// Bulk presence check (POST to avoid query-string length limits)
router.post('/presence/bulk', ctrl.getBulkPresence);

// Search
router.get('/search', ctrl.searchUsers);

// Block/unblock
router.post('/:id/block', ctrl.blockUser);
router.delete('/:id/block', ctrl.unblockUser);
router.get('/blocked', ctrl.getBlockedUsers);

// Public profile (last — avoids conflict with named routes above)
router.get('/:username', ctrl.getPublicProfile);

export { router as usersRouter };
