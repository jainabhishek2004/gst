import jwt from 'jsonwebtoken';
import { User } from './models.js';
import { HttpError } from './http.js';
import { getJwtSecret } from './config.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) throw new HttpError(401, 'Sign in to continue.', 'unauthenticated');
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findById(payload.sub);
    if (!user || !user.active) throw new HttpError(401, 'Sign in to continue.', 'unauthenticated');
    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof HttpError) return next(error);
    return next(new HttpError(401, 'Your session has expired. Sign in again.', 'unauthenticated'));
  }
}

export function requireCompany(req, _res, next) {
  if (!req.user.companyId || req.user.registrationPending) {
    return next(new HttpError(403, 'Finish company registration before using the workspace.', 'company_required'));
  }
  return next();
}

export function requirePendingRegistration(req, _res, next) {
  if (req.user.companyId && !req.user.registrationPending) {
    return next(new HttpError(409, 'This account already belongs to a company.', 'company_exists'));
  }
  return next();
}

export function requireAdmin(req, _res, next) {
  if (req.user.role !== 'company_admin') {
    return next(new HttpError(403, 'Only a company admin can do that.', 'forbidden'));
  }
  return next();
}

export function requireFetchHeader(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Taskflow-Request') === '1') return next();
  return next(new HttpError(403, 'This request was rejected.', 'csrf'));
}
