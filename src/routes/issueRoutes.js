import { Router } from 'express';
import { issueController } from '../controllers/issueController.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalAuth, issueController.list);
router.get('/:id', optionalAuth, issueController.getById);
router.post('/', requireAuth, issueController.create);
router.patch('/:id', requireAuth, issueController.update);
router.delete('/:id', requireAuth, issueController.remove);
router.post('/:id/upvote', requireAuth, issueController.toggleUpvote);
router.patch('/:id/status', requireAuth, requireRole('moderator'), issueController.transitionStatus);

export default router;
