// Limiteur en mémoire par IP. Suffisant pour un seul worker / déploiement mono-noeud.
// Pour un cluster, utiliser un store partagé (Redis). Ici on reste volontairement simple.

export function rateLimit({ windowMs, max, message = 'Trop de tentatives, réessayez plus tard' }) {
  const hits = new Map(); // ip -> number[] (timestamps ms)

  // Nettoyage périodique pour éviter l'accumulation d'IPs inactives.
  const sweeper = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [ip, times] of hits) {
      const kept = times.filter((t) => t > cutoff);
      if (kept.length === 0) hits.delete(ip);
      else hits.set(ip, kept);
    }
  }, windowMs);
  sweeper.unref?.();

  return function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = hits.get(ip) || [];
    const recent = prev.length && prev[0] <= cutoff ? prev.filter((t) => t > cutoff) : prev;

    if (recent.length >= max) {
      const retryAfter = Math.ceil((recent[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(retryAfter, 1)));
      return res.status(429).json({ erreur: message });
    }

    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}
