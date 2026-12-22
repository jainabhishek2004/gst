import { Router } from 'express';
import { User, Company, PasswordReset, Invite } from '../models.js';
import { asyncHandler, HttpError } from '../http.js';
import { hashPassword, verifyPassword, setAuthCookie, clearAuthCookie, publicUser, publicCompany } from '../authHelpers.js';
import { requireAuth } from '../middleware.js';
import { validate, signupSchema, loginSchema, forgotSchema, resetSchema, profileSchema } from '../validate.js';
import { hashToken, randomToken } from '../utils.js';
import { sendMail, resetLink } from '../mailer.js';
import { claimInvite } from '../invites.js';

const router = Router();

router.post('/signup', validate(signupSchema), asyncHandler(async (req, res) => {
  const { name, email, password, inviteToken } = req.valid.body;
  const existing = await User.findOne({ email });
  if (existing && !inviteToken) {
    throw new HttpError(409, 'An account with this email already exists.', 'duplicate_email');
  }
  if (inviteToken) {
    const user = await claimInvite({ token: inviteToken, name, password, existingUser: existing });
    setAuthCookie(res, user);
    return res.status(201).json({ user: publicUser(user) });
  }
  const user = await User.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    role: 'company_admin',
    registrationPending: true,
    active: true,
  });
  setAuthCookie(res, user);
  return res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !matches) {
    throw new HttpError(401, 'The email or password is incorrect.', 'invalid_credentials');
  }
  if (!user.active) throw new HttpError(403, 'This account is deactivated. Contact your company admin.', 'inactive');
  setAuthCookie(res, user);
  return res.json({ user: publicUser(user) });
}));

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const [company, manager] = await Promise.all([
    req.user.companyId && !req.user.registrationPending ? Company.findById(req.user.companyId) : null,
    req.user.managerId ? User.findOne({ _id: req.user.managerId, companyId: req.user.companyId }).select('name email role department') : null,
  ]);
  res.json({
    user: publicUser(req.user),
    company: company ? publicCompany(company) : null,
    manager: manager ? { id: manager._id, name: manager.name, email: manager.email, role: manager.role, department: manager.department || '' } : null,
  });
}));

router.patch('/me', requireAuth, validate(profileSchema), asyncHandler(async (req, res) => {
  const { name, currentPassword, newPassword } = req.valid.body;
  if (name) req.user.name = name;
  if (newPassword) {
    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await verifyPassword(currentPassword || '', user.passwordHash);
    if (!matches) throw new HttpError(400, 'The current password is incorrect.', 'invalid_password');
    user.name = req.user.name;
    user.passwordHash = await hashPassword(newPassword);
    await user.save();
    req.user.name = user.name;
  } else if (name) {
    await req.user.save();
  }
  return res.json({ user: publicUser(req.user) });
}));

router.post('/forgot-password', validate(forgotSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.valid.body.email, active: true });
  const payload = { message: 'If an account exists for that email, a reset link is ready.' };
  if (!user) return res.json(payload);
  const token = randomToken();
  await PasswordReset.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  const url = resetLink(token);
  const mailed = await sendMail({
    to: user.email,
    subject: 'Reset your taskflow password',
    text: `Reset your password: ${url}\nThis link expires in one hour.`,
  });
  if (!mailed.delivered && process.env.EXPOSE_RESET_LINKS === 'true' && process.env.NODE_ENV !== 'production') {
    payload.resetUrl = url;
  }
  return res.json(payload);
}));

router.post('/reset-password', validate(resetSchema), asyncHandler(async (req, res) => {
  const reset = await PasswordReset.findOne({
    tokenHash: hashToken(req.valid.body.token),
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!reset) throw new HttpError(400, 'This reset link is invalid or has expired.', 'invalid_reset');
  const user = await User.findById(reset.userId).select('+passwordHash');
  if (!user || !user.active) throw new HttpError(400, 'This reset link is invalid or has expired.', 'invalid_reset');
  user.passwordHash = await hashPassword(req.valid.body.password);
  await user.save();
  reset.usedAt = new Date();
  await reset.save();
  return res.json({ ok: true });
}));

router.get('/invites/preview', asyncHandler(async (req, res) => {
  const token = String(req.query.token || '');
  if (token.length < 20) throw new HttpError(400, 'This invite is invalid or has expired.', 'invalid_invite');
  const invite = await Invite.findOne({ tokenHash: hashToken(token), acceptedAt: null, expiresAt: { $gt: new Date() } }).populate('companyId', 'legalName tradeName gstin');
  if (!invite) throw new HttpError(400, 'This invite is invalid or has expired.', 'invalid_invite');
  const company = invite.companyId;
  return res.json({
    email: invite.email,
    role: invite.role,
    department: invite.department,
    companyName: company?.tradeName || company?.legalName || 'Company',
  });
}));

export default router;
