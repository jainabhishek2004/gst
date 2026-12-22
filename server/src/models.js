import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    gstin: { type: String, required: true, unique: true, uppercase: true, trim: true },
    legalName: { type: String, default: '' },
    tradeName: { type: String, default: '' },
    address: { type: String, default: '' },
    gstStatus: { type: String, default: '' },
    constitution: { type: String, default: '' },
    taxpayerType: { type: String, default: '' },
    registrationDate: { type: String, default: '' },
    natureOfBusiness: { type: [String], default: [] },
    stateJurisdiction: { type: String, default: '' },
    centralJurisdiction: { type: String, default: '' },
    verificationSource: { type: String, required: true },
    verifiedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);

export const Company = mongoose.models.Company || mongoose.model('Company', companySchema);

const userSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['company_admin', 'manager', 'team_lead', 'employee'],
      required: true,
    },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    department: { type: String, default: '', trim: true },
    active: { type: Boolean, default: true },
    registrationPending: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);

const taskSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'],
      default: 'todo',
    },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    priorityRank: { type: Number, default: 3 },
    dueDate: { type: String, required: true },
    completedAt: { type: Date, default: null },
    evidenceLinks: {
      type: [
        {
          url: String,
          label: String,
          addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          addedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

taskSchema.index({ companyId: 1, dueDate: 1 });
taskSchema.index({ companyId: 1, status: 1 });

export const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);

const activitySchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  previousValue: { type: String, default: '' },
  newValue: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

export const TaskActivity = mongoose.models.TaskActivity || mongoose.model('TaskActivity', activitySchema);

const commentSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Comment = mongoose.models.Comment || mongoose.model('Comment', commentSchema);

const notificationSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true },
  message: { type: String, required: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

const inviteSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['company_admin', 'manager', 'team_lead', 'employee'], required: true },
  department: { type: String, default: '' },
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  acceptedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Invite = mongoose.models.Invite || mongoose.model('Invite', inviteSchema);

const resetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

export const PasswordReset = mongoose.models.PasswordReset || mongoose.model('PasswordReset', resetSchema);

const lookupSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  gstin: { type: String, required: true },
  legalName: { type: String, default: '' },
  tradeName: { type: String, default: '' },
  address: { type: String, default: '' },
  gstStatus: { type: String, default: '' },
  constitution: { type: String, default: '' },
  taxpayerType: { type: String, default: '' },
  registrationDate: { type: String, default: '' },
  natureOfBusiness: { type: [String], default: [] },
  stateJurisdiction: { type: String, default: '' },
  centralJurisdiction: { type: String, default: '' },
  verificationSource: { type: String, required: true },
  retrievedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  consumed: { type: Boolean, default: false },
});

export const GstLookup = mongoose.models.GstLookup || mongoose.model('GstLookup', lookupSchema);

const sessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  cookies: { type: mongoose.Schema.Types.Mixed, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export const GstSession = mongoose.models.GstSession || mongoose.model('GstSession', sessionSchema);
