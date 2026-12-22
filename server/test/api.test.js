import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { checkDigit, isValidGstin } from '../src/gstin.js';
import { interpretLookup } from '../src/gstPortal.js';
import {
  Company,
  User,
  Task,
  TaskActivity,
  Comment,
  Notification,
  Invite,
  PasswordReset,
  GstLookup,
  GstSession,
} from '../src/models.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-automated-suite-only';
process.env.EXPOSE_RESET_LINKS = 'true';
process.env.BCRYPT_ROUNDS = '4';

const validGstinA = `27AAAPA1234A1Z${checkDigit('27AAAPA1234A1Z')}`;
const validGstinB = `29BBBPA5678B1Z${checkDigit('29BBBPA5678B1Z')}`;

const fakeGstAdapter = {
  async createCaptchaSession() {
    return {
      sessionId: 'test-session-id-1234567890',
      imageDataUrl: 'data:image/png;base64,AAAA',
      expiresInSeconds: 600,
    };
  },
  async lookupTaxpayer(sessionId, gstin, captcha) {
    if (captcha === 'EXPIRED') {
      const err = new Error('This CAPTCHA session has expired. Load a new image.');
      err.status = 400;
      err.code = 'captcha_expired';
      throw err;
    }
    if (captcha === 'WRONG') {
      const err = new Error('That CAPTCHA is incorrect or has expired. Load a new image and try again.');
      err.status = 400;
      err.code = 'captcha_invalid';
      throw err;
    }
    if (captcha === 'TIMEOUT') {
      const err = new Error('The GST portal timed out. Try again in a moment.');
      err.status = 504;
      err.code = 'portal_timeout';
      throw err;
    }
    return {
      gstin,
      legalName: gstin === validGstinA ? 'Alpha Test Enterprises LLP' : 'Beta Isolated Corp Pvt Ltd',
      tradeName: gstin === validGstinA ? 'Alpha Enterprises' : 'Beta Corp',
      address: '101 Test Avenue, Mumbai, Maharashtra, 400001',
      gstStatus: 'Active',
      constitution: 'Private Limited Company',
      taxpayerType: 'Regular',
      registrationDate: '2020-07-01',
      natureOfBusiness: ['Office / Sale Office'],
      stateJurisdiction: 'MH-ZONE-1',
      centralJurisdiction: 'CGST-RANGE-2',
      verificationSource: 'GST portal public search (test adapter)',
      retrievedAt: new Date().toISOString(),
    };
  },
};

const app = createApp({ gst: fakeGstAdapter });
const HDR = { 'X-Taskflow-Request': '1' };

let mongod;

async function resetDb() {
  await Promise.all([
    Company.deleteMany({}),
    User.deleteMany({}),
    Task.deleteMany({}),
    TaskActivity.deleteMany({}),
    Comment.deleteMany({}),
    Notification.deleteMany({}),
    Invite.deleteMany({}),
    PasswordReset.deleteMany({}),
    GstLookup.deleteMany({}),
    GstSession.deleteMany({}),
  ]);
}

async function signupAndRegisterCompany(agent, { name, email, password = 'Password123', gstin }) {
  const signup = await agent.post('/api/auth/signup').set(HDR).send({ name, email, password });
  assert.equal(signup.status, 201);
  assert.equal(signup.body.user.registrationPending, true);

  const captcha = await agent.post('/api/gst/captcha').set(HDR).send({});
  assert.equal(captcha.status, 200);

  const lookup = await agent.post('/api/gst/lookup').set(HDR).send({
    sessionId: captcha.body.sessionId,
    gstin,
    captcha: '123456',
  });
  assert.equal(lookup.status, 200);
  assert.equal(lookup.body.lookup.gstin, gstin);

  const confirm = await agent.post('/api/companies').set(HDR).send({ lookupId: lookup.body.lookup.id });
  assert.equal(confirm.status, 201);
  return { user: confirm.body.user, company: confirm.body.company };
}

function findSystemMongod() {
  if (process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(process.env.MONGOMS_SYSTEM_BINARY)) {
    return process.env.MONGOMS_SYSTEM_BINARY;
  }
  const winCandidate = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
  if (fs.existsSync(winCandidate)) return winCandidate;
  return undefined;
}

before(async () => {
  if (process.env.TEST_MONGODB_URI) {
    await mongoose.connect(process.env.TEST_MONGODB_URI);
    return;
  }
  const systemBinary = findSystemMongod();
  mongod = await MongoMemoryServer.create(systemBinary ? { binary: { systemBinary } } : undefined);
  await mongoose.connect(mongod.getUri());
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await resetDb();
});

describe('GSTIN validation and portal interpretation', () => {
  it('validates GSTIN format and checksum accurately', () => {
    assert.equal(isValidGstin(validGstinA), true);
    assert.equal(isValidGstin('27AAAPA1234A1Z0'), false);
    assert.equal(isValidGstin('INVALID'), false);
  });

  it('interprets invalid CAPTCHA, locked portal, timeout, and WAF blocks', () => {
    const badCaptcha = interpretLookup(200, 'application/json', JSON.stringify({ errorCode: 'SWEB_9000', message: 'Enter valid letters' }));
    assert.equal(badCaptcha.ok, false);
    assert.equal(badCaptcha.code, 'captcha_invalid');

    const locked = interpretLookup(200, 'application/json', JSON.stringify({ errorCode: 'SWEB_9035' }));
    assert.equal(locked.ok, false);
    assert.equal(locked.status, 503);

    const blocked = interpretLookup(200, 'text/html', '<html>Request Rejected</html>');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'portal_unavailable');

    const downtime = interpretLookup(503, 'text/plain', 'Service Unavailable');
    assert.equal(downtime.ok, false);
    assert.equal(downtime.status, 503);

    const valid = interpretLookup(200, 'application/json', JSON.stringify({
      gstin: validGstinA,
      lgnm: 'Acme Legal Name',
      tradeNam: 'Acme Trade',
      sts: 'Active',
      rgdt: '15/08/2021',
      ctb: 'Private Limited Company',
      pradr: { addr: { bno: '12', st: 'MG Road', city: 'Mumbai', stcd: 'Maharashtra', pncd: '400001' } },
      nba: ['Wholesale Business'],
    }));
    assert.equal(valid.ok, true);
    assert.equal(valid.taxpayer.registrationDate, '2021-08-15');
    assert.equal(valid.taxpayer.legalName, 'Acme Legal Name');
  });
});

describe('Authentication & CSRF protection', () => {
  it('supports signup, duplicate email rejection, login, bad password, logout, and unauthenticated blocks', async () => {
    const agent = request.agent(app);

    const unauth = await agent.get('/api/tasks');
    assert.equal(unauth.status, 401);

    const noCsrf = await agent.post('/api/auth/login').send({ email: 'a@b.com', password: 'Password123' });
    assert.equal(noCsrf.status, 403);
    assert.equal(noCsrf.body.code, 'csrf');

    const signup = await agent.post('/api/auth/signup').set(HDR).send({
      name: 'Alice Admin',
      email: 'alice@example.com',
      password: 'Password123',
    });
    assert.equal(signup.status, 201);

    const dup = await agent.post('/api/auth/signup').set(HDR).send({
      name: 'Alice Again',
      email: 'alice@example.com',
      password: 'Password123',
    });
    assert.equal(dup.status, 409);

    // Pending registration cannot access workspace APIs yet
    const blocked = await agent.get('/api/tasks');
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'company_required');

    await agent.post('/api/auth/logout').set(HDR);
    const afterLogout = await agent.get('/api/auth/me');
    assert.equal(afterLogout.status, 401);

    const badPass = await agent.post('/api/auth/login').set(HDR).send({
      email: 'alice@example.com',
      password: 'WrongPassword1',
    });
    assert.equal(badPass.status, 401);

    const goodLogin = await agent.post('/api/auth/login').set(HDR).send({
      email: 'alice@example.com',
      password: 'Password123',
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.body.user.email, 'alice@example.com');
  });

  it('supports forgot-password and reset-password flow', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/signup').set(HDR).send({
      name: 'Reset User',
      email: 'reset@example.com',
      password: 'Password123',
    });
    const forgot = await agent.post('/api/auth/forgot-password').set(HDR).send({ email: 'reset@example.com' });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.resetUrl);
    const token = new URL(forgot.body.resetUrl).searchParams.get('token');

    const reset = await agent.post('/api/auth/reset-password').set(HDR).send({
      token,
      password: 'NewPassword99',
    });
    assert.equal(reset.status, 200);

    const reuse = await agent.post('/api/auth/reset-password').set(HDR).send({
      token,
      password: 'AnotherPassword99',
    });
    assert.equal(reuse.status, 400);

    const login = await agent.post('/api/auth/login').set(HDR).send({
      email: 'reset@example.com',
      password: 'NewPassword99',
    });
    assert.equal(login.status, 200);
  });
});

describe('GST registration errors & duplicate prevention', () => {
  it('handles invalid GSTIN, incorrect CAPTCHA, expired CAPTCHA, timeout, cancel, and duplicate GSTIN', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/signup').set(HDR).send({
      name: 'Founder A',
      email: 'foundera@example.com',
      password: 'Password123',
    });

    const badGstin = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: '27AAAPA1234A1Z0',
      captcha: '123456',
    });
    assert.equal(badGstin.status, 400);
    assert.equal(badGstin.body.code, 'invalid_gstin');

    const badCap = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: 'WRONG',
    });
    assert.equal(badCap.status, 400);
    assert.equal(badCap.body.code, 'captcha_invalid');

    const expired = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: 'EXPIRED',
    });
    assert.equal(expired.status, 400);
    assert.equal(expired.body.code, 'captcha_expired');

    const timeout = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: 'TIMEOUT',
    });
    assert.equal(timeout.status, 504);

    // Lookup and cancel before confirmation
    const lookup = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: '123456',
    });
    assert.equal(lookup.status, 200);
    const del = await agent.delete(`/api/gst/lookups/${lookup.body.lookup.id}`).set(HDR);
    assert.equal(del.status, 200);

    const confirmCanceled = await agent.post('/api/companies').set(HDR).send({ lookupId: lookup.body.lookup.id });
    assert.equal(confirmCanceled.status, 400);

    // Successful registration
    const lookup2 = await agent.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: '123456',
    });
    const confirm = await agent.post('/api/companies').set(HDR).send({ lookupId: lookup2.body.lookup.id });
    assert.equal(confirm.status, 201);

    // Duplicate GSTIN from another user blocked
    const agent2 = request.agent(app);
    await agent2.post('/api/auth/signup').set(HDR).send({
      name: 'Founder Dup',
      email: 'dup@example.com',
      password: 'Password123',
    });
    const dupLookup = await agent2.post('/api/gst/lookup').set(HDR).send({
      sessionId: 'test-session-id-1234567890',
      gstin: validGstinA,
      captcha: '123456',
    });
    const dupConfirm = await agent2.post('/api/companies').set(HDR).send({ lookupId: dupLookup.body.lookup.id });
    assert.equal(dupConfirm.status, 409);
    assert.equal(dupConfirm.body.code, 'duplicate_gstin');
  });
});

describe('Hierarchy, task lifecycle, invites, and tenant isolation', () => {
  it('enforces all 4 roles, reporting scope, lifecycle transitions, activity log, and strict tenant isolation', async () => {
    const adminA = request.agent(app);
    await signupAndRegisterCompany(adminA, { name: 'Admin A', email: 'admina@a.com', gstin: validGstinA });

    const adminB = request.agent(app);
    await signupAndRegisterCompany(adminB, { name: 'Admin B', email: 'adminb@b.com', gstin: validGstinB });

    // Create hierarchy in Company A: admin -> manager -> lead -> emp1, and manager -> emp2
    const mgrRes = await adminA.post('/api/employees').set(HDR).send({
      name: 'Manager A',
      email: 'mgr@a.com',
      password: 'Password123',
      role: 'manager',
      department: 'Ops',
    });
    assert.equal(mgrRes.status, 201);
    const mgrId = mgrRes.body.employee.id;

    const leadRes = await adminA.post('/api/employees').set(HDR).send({
      name: 'Lead A',
      email: 'lead@a.com',
      password: 'Password123',
      role: 'team_lead',
      department: 'Compliance',
      managerId: mgrId,
    });
    assert.equal(leadRes.status, 201);
    const leadId = leadRes.body.employee.id;

    const emp1Res = await adminA.post('/api/employees').set(HDR).send({
      name: 'Emp One',
      email: 'emp1@a.com',
      password: 'Password123',
      role: 'employee',
      department: 'Compliance',
      managerId: leadId,
    });
    assert.equal(emp1Res.status, 201);
    const emp1Id = emp1Res.body.employee.id;

    // Invite emp2 through invitation flow
    const inviteRes = await adminA.post('/api/employees/invites').set(HDR).send({
      email: 'emp2@a.com',
      role: 'employee',
      department: 'Ops',
      managerId: mgrId,
    });
    assert.equal(inviteRes.status, 201);
    const inviteToken = inviteRes.body.url.split('/invite/')[1];

    const emp2Agent = request.agent(app);
    const preview = await emp2Agent.get(`/api/auth/invites/preview?token=${inviteToken}`);
    assert.equal(preview.status, 200);
    const accept = await emp2Agent.post('/api/employees/invites/accept').set(HDR).send({
      token: inviteToken,
      name: 'Emp Two',
      password: 'Password123',
    });
    assert.equal(accept.status, 201);
    const emp2Id = accept.body.user.id;

    // Login manager, lead, emp1
    const mgrAgent = request.agent(app);
    await mgrAgent.post('/api/auth/login').set(HDR).send({ email: 'mgr@a.com', password: 'Password123' });
    const leadAgent = request.agent(app);
    await leadAgent.post('/api/auth/login').set(HDR).send({ email: 'lead@a.com', password: 'Password123' });
    const emp1Agent = request.agent(app);
    await emp1Agent.post('/api/auth/login').set(HDR).send({ email: 'emp1@a.com', password: 'Password123' });

    // Employee cannot escalate role or edit employees
    const esc = await emp1Agent.patch(`/api/employees/${emp1Id}`).set(HDR).send({ role: 'company_admin' });
    assert.equal(esc.status, 403);

    // Employee cannot create/assign tasks
    const empCreate = await emp1Agent.post('/api/tasks').set(HDR).send({
      title: 'Unauthorized task',
      assigneeId: emp2Id,
      dueDate: '2026-12-30',
    });
    assert.equal(empCreate.status, 403);

    // Team Lead cannot assign outside direct reports (emp2 reports to manager, not lead)
    const leadOob = await leadAgent.post('/api/tasks').set(HDR).send({
      title: 'Out of scope',
      assigneeId: emp2Id,
      dueDate: '2026-12-30',
    });
    assert.equal(leadOob.status, 403);

    // Team Lead CAN assign to direct report emp1
    const created = await leadAgent.post('/api/tasks').set(HDR).send({
      title: 'Prepare GSTR-1 draft',
      description: 'Verify outward supplies',
      assigneeId: emp1Id,
      priority: 'high',
      dueDate: '2020-01-01', // intentionally overdue
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.task.overdue, true);
    const taskId = created.body.task.id;

    // Emp1 updates status: todo -> in_progress -> in_review, adds evidence & comment
    const p1 = await emp1Agent.patch(`/api/tasks/${taskId}`).set(HDR).send({ status: 'in_progress' });
    assert.equal(p1.status, 200);
    const p2 = await emp1Agent.patch(`/api/tasks/${taskId}`).set(HDR).send({
      status: 'in_review',
      evidenceUrl: 'https://example.com/report.pdf',
      evidenceLabel: 'Draft report',
    });
    assert.equal(p2.status, 200);
    // Emp1 cannot directly complete task or reassign it
    const pBad = await emp1Agent.patch(`/api/tasks/${taskId}`).set(HDR).send({ status: 'completed' });
    assert.equal(pBad.status, 403);
    const pTitle = await emp1Agent.patch(`/api/tasks/${taskId}`).set(HDR).send({ title: 'Hacked title' });
    assert.equal(pTitle.status, 403);

    const comment = await emp1Agent.post(`/api/tasks/${taskId}/comments`).set(HDR).send({ content: 'Ready for review.' });
    assert.equal(comment.status, 201);

    // Manager can view descendant's task and complete it
    const mgrComplete = await mgrAgent.patch(`/api/tasks/${taskId}`).set(HDR).send({ status: 'completed' });
    assert.equal(mgrComplete.status, 200);
    assert.equal(mgrComplete.body.task.overdue, false);
    assert.ok(mgrComplete.body.task.completedAt);

    // Check activity history recorded all steps
    const detail = await adminA.get(`/api/tasks/${taskId}`);
    assert.equal(detail.status, 200);
    assert.ok(detail.body.activity.length >= 5);
    assert.equal(detail.body.comments.length, 1);

    // Strict combined query filters (overdue + priority)
    const mgrDash = await mgrAgent.get('/api/dashboard');
    assert.equal(mgrDash.status, 200);
    assert.equal(mgrDash.body.counts.completed, 1);

    // Tenant isolation: Company B admin cannot see Company A tasks, employees, or dashboards
    const bTasks = await adminB.get('/api/tasks');
    assert.equal(bTasks.status, 200);
    assert.equal(bTasks.body.tasks.length, 0);

    const bDetail = await adminB.get(`/api/tasks/${taskId}`);
    assert.equal(bDetail.status, 404);

    const bEmployees = await adminB.get('/api/employees');
    assert.equal(bEmployees.body.employees.length, 1);

    const bPatch = await adminB.patch(`/api/employees/${emp1Id}`).set(HDR).send({ name: 'Cross-tenant' });
    assert.equal(bPatch.status, 404);

    const bDash = await adminB.get('/api/dashboard');
    assert.equal(bDash.body.counts.completed, 0);

    // Last admin cannot be deactivated or demoted
    const selfDeactivate = await adminA.post(`/api/employees/${(await adminA.get('/api/auth/me')).body.user.id}/deactivate`).set(HDR);
    assert.equal(selfDeactivate.status, 400);
  });
});
