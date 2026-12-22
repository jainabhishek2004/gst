import mongoose from 'mongoose';
import { appTimeZone } from './config.js';
import { Company, User, Task, TaskActivity, Comment, Notification } from './models.js';
import { hashPassword, PRIORITY_RANK } from './authHelpers.js';
import { checkDigit } from './gstin.js';

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error('[seed] Refusing to seed demo data in production (set ALLOW_DEMO_SEED=true to override).');
  process.exit(1);
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gst_taskflow';

function offsetDay(days) {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: appTimeZone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const demoBase = '27AAACT0000D1Z';
const DEMO_GSTIN = `${demoBase}${checkDigit(demoBase)}`;

async function upsertUser(data) {
  let user = await User.findOne({ email: data.email });
  if (user) return user;
  const passwordHash = await hashPassword(data.password);
  return User.create({
    companyId: data.companyId,
    name: data.name,
    email: data.email,
    passwordHash,
    role: data.role,
    department: data.department,
    managerId: data.managerId || null,
    active: true,
    registrationPending: false,
  });
}

async function seed() {
  await mongoose.connect(MONGODB_URI);

  let company = await Company.findOne({ gstin: DEMO_GSTIN });
  if (!company) {
    company = await Company.create({
      gstin: DEMO_GSTIN,
      legalName: 'Taskflow Demo Workspace Private Limited',
      tradeName: 'Taskflow Demo Workspace',
      address: '402 Sample Business Park, Andheri East, Mumbai, Maharashtra, 400069',
      gstStatus: 'Active (Demo Fixture)',
      constitution: 'Private Limited Company',
      taxpayerType: 'Regular',
      registrationDate: '2021-04-01',
      natureOfBusiness: ['Office / Sale Office', 'Recipient of Goods or Services'],
      stateJurisdiction: 'DEMO-STATE-ZONE',
      centralJurisdiction: 'DEMO-CENTRAL-RANGE',
      verificationSource: 'Local demo seed fixture (non-production — not a live GST portal record)',
      verifiedAt: new Date(),
    });
  }

  const admin = await upsertUser({
    companyId: company._id,
    name: 'Ananya Mehta',
    email: 'admin@demo-taskflow.local',
    password: 'Password123',
    role: 'company_admin',
    department: 'Executive',
  });

  const manager = await upsertUser({
    companyId: company._id,
    name: 'Vikram Kulkarni',
    email: 'manager@demo-taskflow.local',
    password: 'Password123',
    role: 'manager',
    department: 'Operations',
    managerId: admin._id,
  });

  const leadCompliance = await upsertUser({
    companyId: company._id,
    name: 'Sneha Joshi',
    email: 'lead@demo-taskflow.local',
    password: 'Password123',
    role: 'team_lead',
    department: 'Compliance',
    managerId: manager._id,
  });

  const leadFinance = await upsertUser({
    companyId: company._id,
    name: 'Rohan Deshmukh',
    email: 'finance.lead@demo-taskflow.local',
    password: 'Password123',
    role: 'team_lead',
    department: 'Finance',
    managerId: manager._id,
  });

  const employee = await upsertUser({
    companyId: company._id,
    name: 'Arjun Nair',
    email: 'employee@demo-taskflow.local',
    password: 'Password123',
    role: 'employee',
    department: 'Compliance',
    managerId: leadCompliance._id,
  });

  const employee2 = await upsertUser({
    companyId: company._id,
    name: 'Priya Sharma',
    email: 'priya@demo-taskflow.local',
    password: 'Password123',
    role: 'employee',
    department: 'Compliance',
    managerId: leadCompliance._id,
  });

  const employee3 = await upsertUser({
    companyId: company._id,
    name: 'Neha Verma',
    email: 'neha@demo-taskflow.local',
    password: 'Password123',
    role: 'employee',
    department: 'Finance',
    managerId: leadFinance._id,
  });

  const existingTasks = await Task.countDocuments({ companyId: company._id });
  if (existingTasks === 0) {
    const specs = [
      {
        title: 'Reconcile GSTR-2B input tax credit register',
        description: 'Cross-check vendor invoices against GSTR-2B statements for the previous filing period and flag mismatches.',
        creatorId: leadCompliance._id,
        assigneeId: employee._id,
        status: 'in_progress',
        priority: 'high',
        dueDate: offsetDay(2),
      },
      {
        title: 'Collect pending vendor HSN confirmations',
        description: 'Follow up with three logistics vendors to confirm revised HSN codes on their Q3 invoices.',
        creatorId: leadCompliance._id,
        assigneeId: employee._id,
        status: 'todo',
        priority: 'urgent',
        dueDate: offsetDay(-2),
      },
      {
        title: 'Prepare monthly compliance summary deck',
        description: 'Summarize filing readiness, overdue items, and reconciliation status for leadership review.',
        creatorId: manager._id,
        assigneeId: leadCompliance._id,
        status: 'in_review',
        priority: 'high',
        dueDate: offsetDay(1),
      },
      {
        title: 'Archive signed purchase order batch #44',
        description: 'Verify countersigned PDFs and attach evidence links before closing out the quarterly audit folder.',
        creatorId: leadCompliance._id,
        assigneeId: employee2._id,
        status: 'in_review',
        priority: 'medium',
        dueDate: offsetDay(4),
      },
      {
        title: 'Update vendor onboarding checklist',
        description: 'Ensure GSTIN validation step and bank verification documents are listed clearly for procurement.',
        creatorId: admin._id,
        assigneeId: manager._id,
        status: 'todo',
        priority: 'medium',
        dueDate: offsetDay(6),
      },
      {
        title: 'Audit branch petty cash vouchers',
        description: 'Review November voucher attachments and reconcile closing balances with the ERP export.',
        creatorId: leadFinance._id,
        assigneeId: employee3._id,
        status: 'overdue_marker',
        priority: 'high',
        dueDate: offsetDay(-4),
      },
      {
        title: 'Close October TDS challan reconciliation',
        description: 'Match bank challan receipts with quarterly TDS filing draft.',
        creatorId: manager._id,
        assigneeId: leadFinance._id,
        status: 'completed',
        priority: 'medium',
        dueDate: offsetDay(-8),
        completedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      },
      {
        title: 'Verify employee reporting structure export',
        description: 'Confirm every active department lead has correct direct reports assigned before Q1 cycle.',
        creatorId: admin._id,
        assigneeId: employee2._id,
        status: 'completed',
        priority: 'low',
        dueDate: offsetDay(-3),
        completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    ];

    const createdTasks = [];
    for (const spec of specs) {
      const status = spec.status === 'overdue_marker' ? 'in_progress' : spec.status;
      const task = await Task.create({
        companyId: company._id,
        title: spec.title,
        description: spec.description,
        creatorId: spec.creatorId,
        assigneeId: spec.assigneeId,
        status,
        priority: spec.priority,
        priorityRank: PRIORITY_RANK[spec.priority],
        dueDate: spec.dueDate,
        completedAt: spec.completedAt || null,
      });
      createdTasks.push(task);

      await TaskActivity.create({
        companyId: company._id,
        taskId: task._id,
        actorId: spec.creatorId,
        action: 'created',
        newValue: task.title,
      });
    }

    await Comment.create({
      companyId: company._id,
      taskId: createdTasks[0]._id,
      authorId: employee._id,
      content: 'Matched 42 of 47 vendor invoices so far. Waiting on two revised credit notes.',
    });
    await Comment.create({
      companyId: company._id,
      taskId: createdTasks[0]._id,
      authorId: leadCompliance._id,
      content: 'Great progress. Flag those two invoices under the comment thread once received.',
    });

    await Notification.insertMany([
      {
        companyId: company._id,
        recipientId: employee._id,
        type: 'task_assigned',
        message: 'Sneha Joshi assigned you “Reconcile GSTR-2B input tax credit register”.',
        taskId: createdTasks[0]._id,
        read: false,
      },
      {
        companyId: company._id,
        recipientId: employee._id,
        type: 'comment',
        message: 'Sneha Joshi commented on “Reconcile GSTR-2B input tax credit register”.',
        taskId: createdTasks[0]._id,
        read: false,
      },
      {
        companyId: company._id,
        recipientId: manager._id,
        type: 'status_changed',
        message: 'Sneha Joshi moved “Prepare monthly compliance summary deck” to in review.',
        taskId: createdTasks[2]._id,
        read: false,
      },
      {
        companyId: company._id,
        recipientId: admin._id,
        type: 'task_assigned',
        message: 'Welcome to the demo workspace. Register a fresh account to test live GST portal lookup.',
        read: false,
      },
    ]);
  }

  console.log('\n[seed] Demo workspace ready (clearly flagged as non-production fixture).');
  console.log(`[seed] Demo GSTIN: ${DEMO_GSTIN}`);
  console.log('[seed] Demo accounts (password for all: Password123):');
  console.log('  Company Admin : admin@demo-taskflow.local');
  console.log('  Manager       : manager@demo-taskflow.local');
  console.log('  Team Lead     : lead@demo-taskflow.local');
  console.log('  Employee      : employee@demo-taskflow.local\n');
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exit(1);
});
