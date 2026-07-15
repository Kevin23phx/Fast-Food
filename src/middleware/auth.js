import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { config } from '../config.js';

const ADMIN_HASH = bcrypt.hashSync(config.adminPassword, 10);

const SESSION_COOKIE = 'st_admin';
const CUISINE_COOKIE = 'st_cuisine';

function sign(scope, issued, ttl) {
  return crypto
    .createHmac('sha256', config.cookieSecret)
    .update(`${scope}:${issued}:${ttl}`)
    .digest('hex');
}

function createToken(scope, ttlMs) {
  const issued = Date.now().toString();
  const ttl = String(ttlMs);
  return `${issued}.${sign(scope, issued, ttl)}.${ttl}`;
}

function verifyToken(token, scope) {
  if (!token || typeof token !== 'string') return false;
  const [issued, sig, ttl] = token.split('.');
  if (!issued || !sig || !ttl) return false;
  const expected = sign(scope, issued, ttl);
  if (expected.length !== sig.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  const age = Date.now() - parseInt(issued, 10);
  if (age > parseInt(ttl, 10)) return false;
  return true;
}

export const createAdminToken = () => createToken('admin', 7 * 24 * 3600 * 1000);
export const createCuisineToken = () => createToken('cuisine', 30 * 24 * 3600 * 1000);

export function checkPassword(plain) {
  if (!plain) return false;
  return bcrypt.compareSync(plain, ADMIN_HASH);
}

export function checkCuisinePin(pin) {
  if (!pin || typeof pin !== 'string') return false;
  const a = Buffer.from(pin.trim());
  const b = Buffer.from(config.cuisinePin);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireAdmin(req, res, next) {
  if (verifyToken(req.cookies?.[SESSION_COOKIE], 'admin')) return next();
  if (req.accepts('html') && !req.originalUrl.startsWith('/api/')) {
    return res.redirect('/admin/login');
  }
  return res.status(401).json({ erreur: 'Non authentifié' });
}

// Cuisine accepte PIN cuisine OU session admin
export function requireCuisine(req, res, next) {
  if (verifyToken(req.cookies?.[CUISINE_COOKIE], 'cuisine')) return next();
  if (verifyToken(req.cookies?.[SESSION_COOKIE], 'admin')) return next();
  if (req.accepts('html') && !req.originalUrl.startsWith('/api/')) {
    return res.redirect('/cuisine/login');
  }
  return res.status(401).json({ erreur: 'Non authentifié' });
}

export { SESSION_COOKIE, CUISINE_COOKIE, verifyToken };
