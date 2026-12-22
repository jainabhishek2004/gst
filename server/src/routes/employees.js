import { Router } from 'express';
import { User, Invite } from '../models.js';
import { asyncHandler, HttpError } from '../http.js';
import { requireAuth, requireCompany, requireAdmin } from '../middleware.js';
import { validate, employeeCreateSchema, employeePatchSchema, idSchema, inviteSchema, acceptInviteSchema } from '../validate.js';
import { hashPassword, publicUser, setAuthCookie } from '../authHelpers.js';
import { assertManagerChoice, canAssignTo, visibleUser } from '../hierarchy.js';
import { hashToken, randomToken } from '../utils.js';
import { claimInvite } from '../invites.js';
import { inviteLink, sendMail } from '../mailer.js';

const router = Router();

async function companyPeople(companyId) {
  return User.find({ companyId });
}

async function assertLastAdmin(user, nextRole, nextActive) {
  if (user.role !== 'company_admin') return;
  const remainsAdmin = (nextRole || user.role) === 'company_admin' && nextActive !== false;
  if (remainsAdmin) return;
  const others = await User.countDocuments({
    companyId: user.companyId,
    role: 'company_admin',
    active: true,
    _id: { $ne: user._id },
  });
  if (others === 0) throw new HttpError(400, 'The company needs at least one active admin.', 'last_admin');
}

router.post('/invites/accept', validate(acceptInviteSchema), asyncHandler(async (req, res) => {
  const user = await claimInvite({
    token: req.valid.body.token,
    name: req.valid.body.name,
    password: req.valid.body.password,
  });
  setAuthCookie(res, user);
  res.status(201).json({ user: publicUser(user) });
}));

router.use(requireAuth, requireCompany);

router.get('/', asyncHandler(async (req, res) => {
  const people = await companyPeople(req.user.companyId);
  let visible = people.filter((person) => visibleUser(req.user, person, people));
  if (req.query.assignable === '1') {
    visible = people.filter((person) => canAssignTo(req.user, person, people));
  }
  const q = String(req.query.q || '').trim().toLowerCase();
  const role = String(req.query.role || '').trim();
  const department = String(req.query.department || '').trim();
  if (role) visible = visible.filter((person) => person.role === role);
  if (department) visible = visible.filter((person) => person.department === department);
  const filtered = q
    ? visible.filter((person) => `${person.name} ${person.email} ${person.department}`.toLowerCase().includes(q))
    : visible;
  res.json({ employees: filtered.map(publicUser) });
}));

router.get('/invites', requireAdmin, asyncHandler(async (req, res) => {
  const invites = await Invite.find({ companyId: req.user.companyId, acceptedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  res.json({
    invites: invites.map((invite) => ({
      id: invite._id,
      email: invite.email,
      role: invite.role,
      department: invite.department,
      managerId: invite.managerId,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    })),
  });
}));

router.post('/invites', requireAdmin, validate(inviteSchema), asyncHandler(async (req, res) => {
  const { email, role, department, managerId } = req.valid.body;
  const people = await companyPeople(req.user.companyId);
  if (managerId) assertManagerChoice(people, managerId, { companyId: req.user.companyId });
  const existing = await User.findOne({ email });
  if (existing?.companyId && String(existing.companyId) !== String(req.user.companyId)) {
    throw new HttpError(409, 'That email already belongs to another company.', 'duplicate_email');
  }
  if (existing?.companyId && !existing.registrationPending) {
    throw new HttpError(409, 'That email is already in this company.', 'duplicate_email');
  }
  const token = randomToken();
  await Invite.updateMany(
    { companyId: req.user.companyId, email, acceptedAt: null, expiresAt: { $gt: new Date() } },
    { expiresAt: new Date() },
  );
  const invite = await Invite.create({
    companyId: req.user.companyId,
    email,
    role,
    department: department || '',
    managerId: managerId || null,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdBy: req.user._id,
  });
  const url = inviteLink(token);
  await sendMail({
    to: email,
    subject: 'You are invited to taskflow',
    text: `Open this link to join your company workspace: ${url}`,
  });
  res.status(201).json({
    invite: { id: invite._id, email, role, department: department || '', expiresAt: invite.expiresAt },
    url,
  });
}));

router.delete('/invites/:id', requireAdmin, validate(idSchema), asyncHandler(async (req, res) => {
  const invite = await Invite.findOne({ _id: req.valid.params.id, companyId: req.user.companyId, acceptedAt: null });
  if (!invite) throw new HttpError(404, 'Invite not found.', 'not_found');
  invite.expiresAt = new Date();
  await invite.save();
  res.json({ ok: true });
}));

router.post('/', requireAdmin, validate(employeeCreateSchema), asyncHandler(async (req, res) => {
  const { name, email, password, role, department, managerId } = req.valid.body;
  const existing = await User.findOne({ email });
  if (existing) throw new HttpError(409, 'An account with this email already exists.', 'duplicate_email');
  const people = await companyPeople(req.user.companyId);
  if (managerId) assertManagerChoice(people, managerId, { companyId: req.user.companyId });
  const user = await User.create({
    companyId: req.user.companyId,
    name,
    email,
    passwordHash: await hashPassword(password),
    role,
    department: department || '',
    managerId: managerId || null,
    active: true,
    registrationPending: false,
  });
  res.status(201).json({ employee: publicUser(user) });
}));

router.patch('/:id', requireAdmin, validate(employeePatchSchema), asyncHandler(async (req, res) => {
  const people = await companyPeople(req.user.companyId);
  const user = people.find((person) => String(person._id) === req.valid.params.id);
  if (!user) throw new HttpError(404, 'Employee not found.', 'not_found');
  const { name, role, department, managerId, newPassword } = req.valid.body;
  if (role || managerId !== undefined) await assertLastAdmin(user, role || user.role, user.active);
  if (name) user.name = name;
  if (role) user.role = role;
  if (department !== undefined) user.department = department;
  if (managerId !== undefined) {
    const nextManager = managerId || null;
    if (nextManager) assertManagerChoice(people, nextManager, { userId: user._id, companyId: req.user.companyId });
    user.managerId = nextManager;
  }
  if (newPassword) user.passwordHash = await hashPassword(newPassword);
  await user.save();
  res.json({ employee: publicUser(user) });
}));

router.post('/:id/deactivate', requireAdmin, validate(idSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.valid.params.id, companyId: req.user.companyId });
  if (!user) throw new HttpError(404, 'Employee not found.', 'not_found');
  if (String(user._id) === String(req.user._id)) {
    throw new HttpError(400, 'Ask another admin to deactivate your account.', 'last_admin');
  }
  await assertLastAdmin(user, user.role, false);
  user.active = false;
  await user.save();
  res.json({ employee: publicUser(user) });
}));

router.post('/:id/reactivate', requireAdmin, validate(idSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.valid.params.id, companyId: req.user.companyId });
  if (!user) throw new HttpError(404, 'Employee not found.', 'not_found');
  user.active = true;
  await user.save();
  res.json({ employee: publicUser(user) });
}));

export default router;
