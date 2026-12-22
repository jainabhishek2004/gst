import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { bcryptRounds, cookieOptions, getJwtSecret } from './config.js';

export async function hashPassword(password) {
  return bcrypt.hash(password, bcryptRounds());
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, getJwtSecret(), { expiresIn: '7d' });
}

export function setAuthCookie(res, user) {
  res.cookie('token', signToken(user), cookieOptions());
}

export function clearAuthCookie(res) {
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined });
}

export function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department || '',
    managerId: user.managerId,
    companyId: user.companyId,
    active: user.active,
    registrationPending: Boolean(user.registrationPending),
    createdAt: user.createdAt,
  };
}

export const PRIORITY_RANK = { urgent: 1, high: 2, medium: 3, low: 4 };

export function publicCompany(company) {
  return {
    id: company._id,
    gstin: company.gstin,
    legalName: company.legalName,
    tradeName: company.tradeName,
    address: company.address,
    gstStatus: company.gstStatus,
    constitution: company.constitution,
    taxpayerType: company.taxpayerType,
    registrationDate: company.registrationDate,
    natureOfBusiness: company.natureOfBusiness || [],
    stateJurisdiction: company.stateJurisdiction,
    centralJurisdiction: company.centralJurisdiction,
    verificationSource: company.verificationSource,
    verifiedAt: company.verifiedAt,
    createdAt: company.createdAt,
  };
}

export function publicLookup(lookup) {
  return {
    id: lookup._id,
    gstin: lookup.gstin,
    legalName: lookup.legalName,
    tradeName: lookup.tradeName,
    address: lookup.address,
    gstStatus: lookup.gstStatus,
    constitution: lookup.constitution,
    taxpayerType: lookup.taxpayerType,
    registrationDate: lookup.registrationDate,
    natureOfBusiness: lookup.natureOfBusiness || [],
    stateJurisdiction: lookup.stateJurisdiction,
    centralJurisdiction: lookup.centralJurisdiction,
    verificationSource: lookup.verificationSource,
    retrievedAt: lookup.retrievedAt,
    expiresAt: lookup.expiresAt,
  };
}
