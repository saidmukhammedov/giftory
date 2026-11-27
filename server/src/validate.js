const fail = (message) => Object.assign(new Error(message), { status: 400 });
const CHECK = 'Check the values you entered';

export const text = (v, max, required) => {
  if (v == null || v === '') {
    if (required) throw fail(required);
    return null;
  }
  if (typeof v !== 'string') throw fail(CHECK);
  const s = v.trim();
  if (!s && required) throw fail(required);
  if (s.length > max) throw fail('That text is too long. Make it shorter.');
  return s || null;
};

export const url = (v) => {
  const s = text(v, 2000);
  if (s == null) return null;
  let u;
  try { u = new URL(s); } catch { throw fail('Links need to start with http:// or https://'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw fail('Links need to start with http:// or https://');
  return u.href;
};

export const image = (v) => {
  const s = text(v, 2000);
  if (s == null || /^\/api\/images\/[0-9a-f-]{36}$/.test(s)) return s;
  return url(s);
};

export const money = (v, message) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e12) throw fail(message);
  return Math.round(n);
};

export const date = (v) => {
  if (v == null || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw fail(CHECK);
  return v;
};

export const email = (v) => {
  const s = text(v, 254)?.toLowerCase();
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw fail('Enter a valid email');
  return s;
};

export const oneOf = (v, options) => {
  if (!options.includes(v)) throw fail(CHECK);
  return v;
};

export const bool = (v) => {
  if (typeof v !== 'boolean') throw fail(CHECK);
  return v;
};

export const pick = (body, rules) =>
  Object.fromEntries(Object.entries(rules).filter(([k]) => body[k] !== undefined).map(([k, rule]) => [k, rule(body[k])]));
