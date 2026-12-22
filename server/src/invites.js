import { User, Invite } from './models.js';
import { HttpError } from './http.js';
import { hashPassword } from './authHelpers.js';
import { hashToken } from './utils.js';
import { assertManagerChoice } from './hierarchy.js';

export async function claimInvite({ token, name, password, existingUser }) {
  const invite = await Invite.findOne({ tokenHash: hashToken(token), acceptedAt: null });
  if (!invite || invite.expiresAt < new Date()) {
    throw new HttpError(400, 'This invite is invalid or has expired.', 'invalid_invite');
  }
  let user = existingUser;
  if (user && user.email !== invite.email) {
    throw new HttpError(403, 'This invite was sent to a different email address.', 'invalid_invite');
  }
  if (!user) user = await User.findOne({ email: invite.email });
  if (user?.companyId && !user.registrationPending) {
    throw new HttpError(409, 'This email already belongs to a company.', 'company_exists');
  }
  const people = await User.find({ companyId: invite.companyId });
  if (invite.managerId) assertManagerChoice(people, invite.managerId, { companyId: invite.companyId });
  if (!user) {
    if (!name || !password) {
      throw new HttpError(400, 'Enter your name and a password to accept this invite.', 'validation_error');
    }
    user = new User({
      email: invite.email,
      name,
      passwordHash: await hashPassword(password),
    });
  } else {
    if (name) user.name = name;
    if (password) user.passwordHash = await hashPassword(password);
    if (!user.passwordHash && password) user.passwordHash = await hashPassword(password);
  }
  user.companyId = invite.companyId;
  user.role = invite.role;
  user.department = invite.department || '';
  user.managerId = invite.managerId || null;
  user.registrationPending = false;
  user.active = true;
  await user.save();
  invite.acceptedAt = new Date();
  await invite.save();
  return user;
}
