import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import * as ctrl from './ajo.controller';

const router = Router();
router.use(requireAuth);

// List all groups the current user belongs to
router.get('/', ctrl.listGroups);

// Create a new Ajo group for a conversation
router.post('/', ctrl.createGroup);

// Get Ajo group by conversation ID (must be before /:ajoGroupId to avoid param capture)
router.get('/conversation/:conversationId', ctrl.getGroup);

// Get Ajo group by ID
router.get('/:ajoGroupId', ctrl.getGroupById);

// Contribute to active round (manual pay-in)
router.post('/:ajoGroupId/contribute', ctrl.contribute);

// Add member to pending group (organiser only)
router.post('/:ajoGroupId/members', ctrl.addMember);

// Activate pending group (organiser only — after all members join)
router.post('/:ajoGroupId/activate', ctrl.activate);

// Dissolve group (organiser only — refunds current round)
router.delete('/:ajoGroupId', ctrl.dissolve);

// Get contribution statement (JSON or HTML)
router.get('/:ajoGroupId/statement', ctrl.statement);

export { router as ajoRouter };
