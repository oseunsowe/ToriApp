import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import * as ctrl from './groups.controller';

const router = Router();
router.use(requireAuth);

router.post('/', ctrl.createGroup);
router.get('/', ctrl.listMyGroups);

// Public invite join (auth still required — need to be a Toriapp user)
router.post('/join/:token', ctrl.joinViaInvite);

router.get('/:id', ctrl.getGroup);
router.patch('/:id', ctrl.updateSettings);
router.post('/:id/leave', ctrl.leaveGroup);

router.post('/:id/members', ctrl.addMembers);
router.delete('/:id/members/:memberId', ctrl.removeMember);
router.patch('/:id/members/:memberId/role', ctrl.promoteMember);

router.post('/:id/invite-link', ctrl.generateInviteLink);
router.delete('/:id/invite-link', ctrl.revokeInviteLink);

router.post('/:id/announcements', ctrl.postAnnouncement);

export { router as groupsRouter };
