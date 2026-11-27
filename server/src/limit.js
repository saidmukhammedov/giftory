import { one } from './db.js';

export const clientIp = (req) => req.get('x-real-ip') || req.get('x-forwarded-for')?.split(',')[0].trim() || req.socket.remoteAddress;

export const limit = (name, max, seconds, key = clientIp) => async (req, res, next) => {
  if (process.env.RATE_LIMIT === 'off') return next();
  const row = await one(
    `INSERT INTO rate_limits (key, window_start, hits) VALUES ($1, now(), 1)
     ON CONFLICT (key) DO UPDATE SET
       window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN now() ELSE rate_limits.window_start END,
       hits = CASE WHEN rate_limits.window_start < now() - make_interval(secs => $2) THEN 1 ELSE rate_limits.hits + 1 END
     RETURNING hits, ceil(extract(epoch FROM rate_limits.window_start + make_interval(secs => $2) - now()))::int AS wait`,
    [`${name}:${String(key(req) || 'none').toLowerCase().slice(0, 200)}`, seconds]
  );
  if (row.hits <= max) return next();
  res.set('Retry-After', String(Math.max(row.wait, 1)));
  res.status(429).json({ message: 'Too many tries. Wait a little and try again.' });
};

export const byUser = (req) => req.userId;
export const byEmail = (req) => req.body?.email?.trim();
