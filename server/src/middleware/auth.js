import jwt from 'jsonwebtoken';
import { one } from '../db.js';

const secret = () => process.env.JWT_SECRET;
export const verify = (token) => jwt.verify(token, secret(), { algorithms: ['HS256'] });
export const sign = (payload, expiresIn) => jwt.sign(payload, secret(), { algorithm: 'HS256', expiresIn });

const readUser = async (req) => {
  const token = req.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const { id, iat } = verify(token);
    const user = await one('SELECT id FROM users WHERE id = $1 AND sessions_valid_after <= to_timestamp($2)', [id, iat]);
    return user?.id || null;
  } catch {
    return null;
  }
};

export const requireAuth = async (req, res, next) => {
  req.userId = await readUser(req);
  if (!req.userId) return res.status(401).json({ message: 'Log in to continue' });
  next();
};

export const optionalAuth = async (req, _res, next) => {
  req.userId = await readUser(req);
  next();
};

export const signToken = (id) => sign({ id }, '30d');
