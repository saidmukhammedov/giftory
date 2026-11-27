import crypto from 'node:crypto';
import { Router } from 'express';
import { query, one, updates } from '../db.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { removeImages } from './images.js';
import { notifyThanks } from '../bot.js';
import { limit, byUser } from '../limit.js';
import * as v from '../validate.js';

const router = Router();
export const fail = (status, message) => Object.assign(new Error(message), { status });

const LIST_COLUMNS = { title: 'title', occasion: 'occasion', eventDate: 'event_date', note: 'note', thanks: 'thanks' };
const LIST_RULES = {
  title: (x) => v.text(x, 120, 'Give your wishlist a name'),
  occasion: (x) => v.text(x, 60),
  eventDate: v.date,
  note: (x) => v.text(x, 1000),
  thanks: (x) => v.text(x, 1000),
};
export const ITEM_COLUMNS = { name: 'name', link: 'link', price: 'price', image: 'image', note: 'note', priority: 'priority', isGroupGift: 'is_group_gift', received: 'received' };
export const ITEM_RULES = {
  name: (x) => v.text(x, 200, 'Give the wish a name'),
  link: v.url,
  price: (x) => v.money(x, 'Enter a price in so‘m'),
  image: v.image,
  note: (x) => v.text(x, 1000),
  priority: (x) => v.oneOf(x, ['low', 'medium', 'high']),
  isGroupGift: v.bool,
  received: v.bool,
};
const MAX_LISTS = 100;
const MAX_ITEMS = 200;

const toList = (w) => ({ id: w.id, title: w.title, occasion: w.occasion, eventDate: w.event_date, note: w.note, thanks: w.thanks, slug: w.slug, createdAt: w.created_at });

export async function serializeItems(items, userId, ownerView = false) {
  const ids = items.map((i) => i.id);
  const stats = ids.length
    ? await query(
        `SELECT item_id, count(DISTINCT user_id)::int AS contributors,
                coalesce(sum(amount) FILTER (WHERE user_id = $2::uuid), 0)::bigint AS mine,
                coalesce(bool_and(paid) FILTER (WHERE user_id = $2::uuid), false) AS my_paid,
                coalesce(bool_or(signed) FILTER (WHERE user_id = $2::uuid), false) AS my_signed
         FROM contributions WHERE item_id = ANY($1::uuid[]) GROUP BY item_id`,
        [ids, userId || null]
      )
    : [];
  const byItem = Object.fromEntries(stats.map((s) => [s.item_id, s]));
  const people = ids.length
    ? await query(
        `SELECT c.item_id, u.id, u.name, sum(c.amount)::bigint AS amount, bool_and(c.paid) AS paid, bool_or(c.signed) AS signed
         FROM contributions c JOIN users u ON u.id = c.user_id WHERE c.item_id = ANY($1::uuid[]) GROUP BY c.item_id, u.id, u.name ORDER BY u.name`,
        [ids]
      )
    : [];
  const names = Object.fromEntries(
    (await query('SELECT id, name FROM users WHERE id = ANY($1::uuid[])', [items.flatMap((i) => [i.reserved_by, i.collector_id]).filter(Boolean)])).map((u) => [u.id, u.name])
  );

  return items.map((i) => {
    const s = byItem[i.id] || {};
    const givers = people.filter((p) => p.item_id === i.id);
    const base = {
      id: i.id, name: i.name, link: i.link, price: i.price, image: i.image, note: i.note, priority: i.priority,
      isGroupGift: i.is_group_gift, isReserved: !!i.reserved_by, funded: i.funded, contributors: s.contributors || 0, received: i.received,
    };
    if (ownerView) {
      return {
        ...base,
        from: [...(i.signed && i.reserved_by ? [names[i.reserved_by]] : []), ...givers.filter((g) => g.signed).map((g) => g.name)],
      };
    }
    const isCollector = !!userId && i.collector_id === userId;
    return {
      ...base,
      reservedByMe: !!userId && i.reserved_by === userId,
      myContribution: s.mine || 0,
      myPaid: s.my_paid || false,
      signed: i.reserved_by === userId ? i.signed : s.my_signed || false,
      collector: i.collector_id ? { name: names[i.collector_id], isMe: isCollector } : null,
      chippers: isCollector ? givers.map((g) => ({ name: g.name, amount: g.amount, paid: g.paid })) : undefined,
    };
  });
}

export async function ownedList(id, userId) {
  const list = await one('SELECT * FROM wishlists WHERE id = $1', [id]);
  if (!list) throw fail(404, 'Wishlist not found');
  if (list.owner_id !== userId) throw fail(403, 'Only the owner can do this');
  return list;
}

router.get('/mine', requireAuth, async (req, res) => {
  const rows = await query(
    `SELECT w.*, count(i.id)::int AS total, count(i.reserved_by)::int AS reserved
     FROM wishlists w LEFT JOIN items i ON i.wishlist_id = w.id
     WHERE w.owner_id = $1 GROUP BY w.id ORDER BY w.created_at DESC`,
    [req.userId]
  );
  res.json(rows.map((w) => ({ ...toList(w), total: w.total, reserved: w.reserved })));
});

router.post('/', requireAuth, limit('lists', 30, 3600, byUser), async (req, res) => {
  const b = { ...v.pick(req.body, LIST_RULES), title: LIST_RULES.title(req.body.title) };
  const { n } = await one('SELECT count(*)::int AS n FROM wishlists WHERE owner_id = $1', [req.userId]);
  if (n >= MAX_LISTS) throw fail(409, `You can have up to ${MAX_LISTS} wishlists`);
  const list = await one(
    'INSERT INTO wishlists (owner_id, title, occasion, event_date, note, slug) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [req.userId, b.title, b.occasion ?? null, b.eventDate ?? null, b.note ?? null, crypto.randomBytes(6).toString('base64url')]
  );
  res.status(201).json(toList(list));
});

router.get('/:slug', optionalAuth, async (req, res) => {
  const list = await one(
    `SELECT w.*, u.name AS owner_name, u.avatar_url AS owner_avatar,
            EXISTS (SELECT 1 FROM follows WHERE follower_id = $2::uuid AND followee_id = w.owner_id) AS following
     FROM wishlists w JOIN users u ON u.id = w.owner_id WHERE w.slug = $1`,
    [req.params.slug, req.userId || null]
  );
  if (!list) throw fail(404, 'This wishlist does not exist or was deleted');
  const isOwner = list.owner_id === req.userId;
  const items = await query('SELECT * FROM items WHERE wishlist_id = $1 ORDER BY created_at', [list.id]);
  res.json({
    wishlist: { ...toList(list), owner: { id: list.owner_id, name: list.owner_name, avatarUrl: list.owner_avatar, following: list.following } },
    isOwner,
    items: await serializeItems(items, isOwner ? null : req.userId, isOwner),
  });
});

router.patch('/:id', requireAuth, async (req, res) => {
  await ownedList(req.params.id, req.userId);
  const b = v.pick(req.body, LIST_RULES);
  const { sql, values } = updates(b, LIST_COLUMNS, 2);
  if (!sql) throw fail(400, 'Nothing to update');
  const list = await one(`UPDATE wishlists SET ${sql} WHERE id = $1 RETURNING *`, [req.params.id, ...values]);
  if (b.thanks) await notifyThanks(list.id);
  res.json(toList(list));
});

router.delete('/:id', requireAuth, async (req, res) => {
  await ownedList(req.params.id, req.userId);
  const items = await query('SELECT image FROM items WHERE wishlist_id = $1 AND image IS NOT NULL', [req.params.id]);
  await query('DELETE FROM wishlists WHERE id = $1', [req.params.id]);
  await removeImages(items.map((i) => i.image));
  res.status(204).end();
});

router.post('/:id/items', requireAuth, limit('items', 200, 3600, byUser), async (req, res) => {
  await ownedList(req.params.id, req.userId);
  const b = { priority: 'medium', isGroupGift: false, ...v.pick(req.body, ITEM_RULES), name: ITEM_RULES.name(req.body.name), price: ITEM_RULES.price(req.body.price) };
  const { n } = await one('SELECT count(*)::int AS n FROM items WHERE wishlist_id = $1', [req.params.id]);
  if (n >= MAX_ITEMS) throw fail(409, `A wishlist can have up to ${MAX_ITEMS} wishes`);
  const item = await one(
    `INSERT INTO items (wishlist_id, name, price, link, image, note, priority, is_group_gift)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [req.params.id, b.name, b.price, b.link ?? null, b.image ?? null, b.note ?? null, b.priority, b.isGroupGift]
  );
  res.status(201).json((await serializeItems([item], null, true))[0]);
});

export default router;
