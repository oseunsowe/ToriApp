import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import * as ctrl from './messaging.controller';

const router = Router();

router.use(requireAuth);

// Conversations
router.get('/conversations', ctrl.getConversations);
router.post('/conversations', ctrl.createConversation);
router.get('/conversations/:conversationId', ctrl.getConversationMeta);

// Message history (cursor-paginated)
router.get('/conversations/:conversationId/messages', ctrl.getMessages);
router.get('/:conversationId', ctrl.getMessagesLegacy);

// Forward (anti-misinformation: max 5 recipients)
router.post('/:messageId/forward', ctrl.forwardMessage);

// Delete actions
router.delete('/:id/me', ctrl.deleteForMe);
router.delete('/:id/everyone', ctrl.deleteForEveryone);

// Reactions
router.post('/:id/react', ctrl.addReaction);
router.delete('/:id/react', ctrl.removeReaction);
router.post('/:id/reactions', ctrl.addReaction);
router.delete('/:id/reactions', ctrl.removeReaction);

export { router as messagingRouter };
