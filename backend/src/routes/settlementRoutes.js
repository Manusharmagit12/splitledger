import { Router } from 'express';
import { listMySettlements } from '../controllers/settlementController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/my', listMySettlements);

export default router;
