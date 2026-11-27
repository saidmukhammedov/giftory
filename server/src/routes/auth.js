import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { one, query, updates } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { telegramEnabled } from './telegram.js';
import { botEnabled, checkInitData } from '../bot.js';
import { mailEnabled, sendMail } from '../mail.js';
import { text } from '../texts.js';
import { limit, byEmail, byUser } from '../limit.js';
import * as v from '../validate.js';

const router = Router();
const LANGS = ['uz', 'ru', 'en'];
const DUMMY_HASH = '$2a$10$skn4d6SP.Wy4wHFjl3FYjemCTIC257cVqaX/JPpvAteFXnmYhF.l2';
const fail = (status, message) => Object.assign(new Error(message), { status });

const hash = (raw) => crypto.createHash('sha256').update(raw).digest('hex');
const newPassword = (password) => {
  if (typeof password !== 'string' || password.length < 8) throw fail(400, 'Password needs at least 8 characters');
  if (password.length > 72) throw fail(400, 'Password can be at most 72 characters');
  return bcrypt.hash(password, 10);
};
const endSessions = (id) => query("UPDATE users SET sessions_valid_after = date_trunc('second', now()) WHERE id = $1", [id]);

const ME = `SELECT id, name, email, avatar_url AS "avatarUrl", telegram_id IS NOT NULL AS telegram, password_hash IS NOT NULL AS "hasPassword",
  birthday, lang, bot_ok AS "botOk", (email IS NULL AND telegram_id IS NULL) AS guest,
  email_verified_at IS NOT NULL AS "emailVerified", pending_email AS "pendingEmail" FROM users WHERE id = $1`;
const me = async (id) => {
  const user = await one(ME, [id]);
  if (!user) throw fail(404, 'Account not found');
  return user;
};

async function sendVerification(userId, email, lang) {
  if (!mailEnabled()) return;
  const raw = crypto.randomBytes(32).toString('base64url');
  await query('DELETE FROM email_tokens WHERE user_id = $1', [userId]);
  await query("INSERT INTO email_tokens (token_hash, user_id, email, expires_at) VALUES ($1, $2, $3, now() + interval '24 hours')", [hash(raw), userId, email]);
  const link = `${process.env.PUBLIC_URL}/verify#token=${raw}`;
  await sendMail({ to: email, subject: text(lang, 'verifySubject'), body: text(lang, 'verifyBody', { link }) }).catch((e) => console.error('Verify email failed:', e.message));
}

router.post('/register', limit('register', 10, 3600), async (req, res) => {
  const name = v.text(req.body.name, 80, 'Enter your name and email');
  const email = v.email(req.body.email);
  if (!email) throw fail(400, 'Enter your name and email');
  if (req.body.acceptTerms !== true) throw fail(400, 'Please accept the Terms and Privacy Policy to continue');
  const lang = LANGS.includes(req.body.lang) ? req.body.lang : null;
  try {
    const user = await one(
      'INSERT INTO users (name, email, password_hash, lang, terms_accepted_at) VALUES ($1, $2, $3, $4, now()) RETURNING id',
      [name, email, await newPassword(req.body.password), lang]
    );
    await sendVerification(user.id, email, lang || 'en');
    res.status(201).json({ token: signToken(user.id), user: await me(user.id) });
  } catch (e) {
    if (e.code === '23505') throw fail(409, 'This email already has an account. Log in instead.');
    throw e;
  }
});

router.post('/login', limit('login-ip', 30, 900), limit('login', 8, 900, byEmail), async (req, res) => {
  const user = await one('SELECT id, password_hash FROM users WHERE email = $1', [String(req.body.email || '').trim().toLowerCase()]);
  const ok = await bcrypt.compare(String(req.body.password || ''), user?.password_hash || DUMMY_HASH);
  if (!ok || !user?.password_hash) throw fail(401, 'Wrong email or password');
  res.json({ token: signToken(user.id), user: await me(user.id) });
});

router.post('/guest', limit('guest', 10, 3600), async (req, res) => {
  const name = v.text(req.body.name, 80, 'Enter your name');
  if (req.body.acceptTerms !== true) throw fail(400, 'Please accept the Terms and Privacy Policy to continue');
  const user = await one('INSERT INTO users (name, terms_accepted_at) VALUES ($1, now()) RETURNING id', [name]);
  res.status(201).json({ token: signToken(user.id), user: await me(user.id) });
});

router.post('/webapp', limit('webapp', 60, 600), async (req, res) => {
  const data = checkInitData(req.body.initData);
  if (!data?.user?.id) throw fail(401, 'Telegram login didn’t finish. Try again.');
  const tg = data.user;
  const name = ([tg.first_name, tg.last_name].filter(Boolean).join(' ') || tg.username || 'Telegram user').slice(0, 80);
  const lang = LANGS.includes(tg.language_code) ? tg.language_code : null;
  const user = await one(
    `INSERT INTO users (name, telegram_id, avatar_url, lang, bot_ok, terms_accepted_at) VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (telegram_id) DO UPDATE SET avatar_url = coalesce(EXCLUDED.avatar_url, users.avatar_url),
       bot_ok = users.bot_ok OR EXCLUDED.bot_ok, lang = coalesce(users.lang, EXCLUDED.lang) RETURNING id`,
    [name, String(tg.id), tg.photo_url || null, lang, !!tg.allows_write_to_pm]
  );
  res.json({ token: signToken(user.id), user: await me(user.id), startParam: data.startParam || null });
});

router.post('/forgot', limit('forgot-ip', 10, 3600), limit('forgot', 3, 3600, byEmail), async (req, res) => {
  if (!mailEnabled()) throw fail(503, 'Password reset by email isn’t set up yet. Log in with Telegram instead.');
  const email = v.email(req.body.email);
  const user = email && (await one('SELECT id, lang FROM users WHERE email = $1', [email]));
  if (user) {
    const raw = crypto.randomBytes(32).toString('base64url');
    await query("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [hash(raw), user.id]);
    const lang = LANGS.includes(req.body.lang) ? req.body.lang : user.lang || 'en';
    const link = `${process.env.PUBLIC_URL}/reset#token=${raw}`;
    try {
      await sendMail({ to: email, subject: text(lang, 'resetSubject'), body: text(lang, 'resetBody', { link }) });
    } catch (e) {
      console.error('Reset email failed:', e.message);
      throw fail(502, 'We couldn’t send the email. Try again later.');
    }
  }
  res.json({ ok: true });
});

router.post('/reset', limit('reset', 10, 900), async (req, res) => {
  const passwordHash = await newPassword(req.body.password);
  const row = await one('DELETE FROM password_resets WHERE token_hash = $1 RETURNING user_id, expires_at > now() AS valid', [hash(String(req.body.token || ''))]);
  if (!row?.valid) throw fail(400, 'This reset link has expired. Ask for a new one.');
  await query('UPDATE users SET password_hash = $2, email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1', [row.user_id, passwordHash]);
  await query('DELETE FROM password_resets WHERE user_id = $1', [row.user_id]);
  await endSessions(row.user_id);
  res.json({ token: signToken(row.user_id), user: await me(row.user_id) });
});

router.post('/verify', limit('verify', 20, 900), async (req, res) => {
  const row = await one('DELETE FROM email_tokens WHERE token_hash = $1 RETURNING user_id, email, expires_at > now() AS valid', [hash(String(req.body.token || ''))]);
  if (!row?.valid) throw fail(400, 'This link has expired. Ask for a new one from your profile.');
  try {
    await query('UPDATE users SET email = $2, email_verified_at = now(), pending_email = NULL WHERE id = $1', [row.user_id, row.email]);
  } catch (e) {
    if (e.code === '23505') throw fail(409, 'Another account already uses this email');
    throw e;
  }
  res.json({ email: row.email });
});

router.post('/verify/resend', requireAuth, limit('verify-resend', 3, 3600, byUser), async (req, res) => {
  const user = await me(req.userId);
  const target = user.pendingEmail || (!user.emailVerified && user.email);
  if (!target) throw fail(400, 'Your email is already confirmed');
  await sendVerification(req.userId, target, user.lang || 'en');
  res.json({ user });
});

router.get('/providers', (_req, res) =>
  res.json({ telegram: telegramEnabled(), reset: mailEnabled(), bot: botEnabled() ? process.env.TELEGRAM_BOT_USERNAME || null : null })
);

router.get('/me', requireAuth, async (req, res) => res.json({ user: await me(req.userId) }));

router.patch('/me', requireAuth, async (req, res) => {
  const user = await me(req.userId);
  const b = req.body;
  const set = {};
  if ('name' in b) set.name = v.text(b.name, 80, 'Enter your name');
  if ('birthday' in b) set.birthday = v.date(b.birthday);
  if (LANGS.includes(b.lang)) set.lang = b.lang;
  if ('email' in b) {
    const email = v.email(b.email);
    if (!email && user.hasPassword) throw fail(400, 'You log in with email, so it can’t be empty');
    if (email !== user.email) {
      if (!email) set.email = null;
      else if (mailEnabled()) {
        if (await one('SELECT 1 FROM users WHERE email = $1', [email])) throw fail(409, 'Another account already uses this email');
        set.pendingEmail = email;
      } else set.email = email;
    }
  }
  const { sql, values } = updates(set, { name: 'name', email: 'email', birthday: 'birthday', lang: 'lang', pendingEmail: 'pending_email' }, 2);
  if (sql) {
    try {
      await query(`UPDATE users SET ${sql} WHERE id = $1`, [req.userId, ...values]);
    } catch (e) {
      if (e.code === '23505') throw fail(409, 'Another account already uses this email');
      throw e;
    }
  }
  if (set.pendingEmail) await sendVerification(req.userId, set.pendingEmail, set.lang || user.lang || 'en');
  res.json({ user: await me(req.userId) });
});

router.put('/password', requireAuth, limit('password', 10, 900, byUser), async (req, res) => {
  const row = await one('SELECT email, password_hash FROM users WHERE id = $1', [req.userId]);
  if (!row.email) throw fail(400, 'Add an email first, so you can log in with it');
  if (row.password_hash && !(await bcrypt.compare(String(req.body.currentPassword || ''), row.password_hash))) throw fail(400, 'Your current password is wrong');
  await query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.userId, await newPassword(req.body.newPassword)]);
  await endSessions(req.userId);
  res.json({ token: signToken(req.userId), user: await me(req.userId) });
});

router.delete('/telegram', requireAuth, async (req, res) => {
  const user = await me(req.userId);
  if (!user.email || !user.hasPassword) throw fail(400, 'Set an email and password first, or you would lose access to your account');
  await query('UPDATE users SET telegram_id = NULL WHERE id = $1', [req.userId]);
  res.json({ user: await me(req.userId) });
});

router.delete('/me', requireAuth, async (req, res) => {
  await query('DELETE FROM users WHERE id = $1', [req.userId]);
  res.status(204).end();
});

export default router;
