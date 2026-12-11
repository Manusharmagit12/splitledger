import { Router } from 'express';
import { demoLogin, getMe, login, register, searchUsers } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/demo-login', authLimiter, demoLogin);
router.get('/me', authenticate, getMe);
router.get('/users/search', authenticate, searchUsers);

export default router;
