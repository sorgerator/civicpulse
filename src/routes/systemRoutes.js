import { Router } from 'express';
import { systemController } from '../controllers/systemController.js';

const router = Router();

router.get('/health', systemController.health);
router.get('/config', systemController.publicConfig);

export default router;
