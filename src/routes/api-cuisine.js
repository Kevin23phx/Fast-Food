import { Router } from 'express';
import { checkCuisinePin, createCuisineToken, CUISINE_COOKIE } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rate-limit.js';

const router = Router();

const pinLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

router.post('/login', pinLimiter, (req, res) => {
  const { pin } = req.body || {};
  if (!checkCuisinePin(pin)) return res.status(401).json({ erreur: 'PIN invalide' });
  res.cookie(CUISINE_COOKIE, createCuisineToken(), {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 24 * 3600 * 1000,
  });
  res.json({ success: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie(CUISINE_COOKIE);
  res.json({ success: true });
});

export default router;
