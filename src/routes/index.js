import { Router } from 'express';
import analyticsRoutes from './analyticsRoutes.js';
import authRoutes from './authRoutes.js';
import issueRoutes from './issueRoutes.js';
import systemRoutes from './systemRoutes.js';

const router = Router();

router.use('/', systemRoutes);
router.use('/auth', authRoutes);
router.use('/issues', issueRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
