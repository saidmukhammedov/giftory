import express, { Router } from 'express';
import { one, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { limit, byUser } from '../limit.js';

const router = Router();
const TYPES = ['image/webp', 'image/jpeg', 'image/png'];
const PREFIX = '/api/images/';
const fail = (status, message) => Object.assign(new Error(message), { status });
const sniff = (b) => {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
};

router.post('/', requireAuth, limit('images', 60, 3600, byUser), express.raw({ type: TYPES, limit: '3mb' }), async (req, res) => {
  const mime = Buffer.isBuffer(req.body) && req.body.length > 12 && sniff(req.body);
  if (!mime) throw fail(400, 'Choose a JPG, PNG or WebP photo');
  const { id } = await one('INSERT INTO images (owner_id, mime, data) VALUES ($1, $2, $3) RETURNING id', [req.userId, mime, req.body]);
  res.status(201).json({ url: PREFIX + id });
});

router.get('/:id', async (req, res) => {
  const img = await one('SELECT mime, data FROM images WHERE id = $1', [req.params.id]);
  if (!img) throw fail(404, 'Photo not found');
  res.set({ 'Content-Type': img.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cache-Control': 'public, max-age=31536000, s-maxage=86400, immutable' }).send(img.data);
});

export const removeImages = (urls) => {
  const ids = urls.filter((u) => u?.startsWith(PREFIX)).map((u) => u.slice(PREFIX.length));
  return ids.length ? query('DELETE FROM images WHERE id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM items WHERE image = $2 || images.id::text)', [ids, PREFIX]) : null;
};

export default router;
