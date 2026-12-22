import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export const ROLES = ['company_admin', 'manager', 'team_lead', 'employee'];
export const STATUSES = ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'];
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

export function clientOrigins() {
  return (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

export function publicClientOrigin() {
  return clientOrigins()[0];
}

export function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is required in production');
  }
  return 'dev-only-secret-change-me';
}

export function bcryptRounds() {
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);
  return Number.isFinite(rounds) && rounds >= 4 ? rounds : 12;
}

export function appTimeZone() {
  return process.env.APP_TIMEZONE || 'Asia/Kolkata';
}

export function cookieOptions() {
  const sameSite = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
  const secure = process.env.NODE_ENV === 'production' || sameSite === 'none';
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}
