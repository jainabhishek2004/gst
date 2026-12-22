import { Router } from 'express';
import { User, Task, TaskActivity, Comment, Notification } from '../models.js';
import { asyncHandler, HttpError } from '../http.js';
import { requireAuth, requireCompany } from '../middleware.js';
import { validate, taskCreateSchema, taskPatchSchema, commentSchema, idSchema } from '../validate.js';
import { PRIORITY_RANK } from '../authHelpers.js';
import { appTimeZone } from '../config.js';
import { canAssignTo, canManageTask, canViewTask, allowedStatuses, reportingScope } from '../hierarchy.js';
import { escapeRegex, isHttpUrl, todayISO } from '../utils.js';

const router = Router();
router.use(requireAuth, requireCompany);

async function peopleFor(user) {
  return User.find({ companyId: user.companyId });
}

function brief(person) {
  if (!person) return null;
  return {
    id: person._id,
    name: person.name,
    email: person.email,
    role: person.role,
    department: person.department || '',
    active: person.active,
  };
}

function scopeFilter(actor, people) {
  if (actor.role === 'company_admin') return { companyId: actor.companyId };
  const ids = [...reportingScope(actor, people)];
  return {
    companyId: actor.companyId,
    $or: [{ assigneeId: actor._id }, { creatorId: actor._id }, { assigneeId: { $in: ids } }],
  };
}

export function presentTask(task, people) {
  const assignee = people.find((person) => String(person._id) === String(task.assigneeId));
  const creator = people.find((person) => String(person._id) === String(task.creatorId));
  return {
    id: task._id,
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    overdue: Boolean(task.dueDate && task.dueDate < todayISO(appTimeZone()) && !['completed', 'cancelled'].includes(task.status)),
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    assignee: brief(assignee),
    creator: brief(creator),
    evidenceLinks: (task.evidenceLinks || []).map((link) => ({
      url: link.url,
      label: link.label || link.url,
      addedBy: link.addedBy,
      addedAt: link.addedAt,
    })),
  };
}

function permissions(actor, task, people) {
  const manage = canManageTask(actor, task, people);
  const statuses = allowedStatuses(actor, task, people);
  const assignee = String(task.assigneeId) === String(actor._id);
  return {
    canManage: manage,
    canComment: canViewTask(actor, task, people),
    canAddEvidence: manage || assignee,
    allowedStatuses: statuses,
  };
}

async function loadVisibleTask(req) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    throw new HttpError(400, 'That record id is not valid.', 'invalid_id');
  }
  const people = await peopleFor(req.user);
  const task = await Task.findOne({ _id: req.params.id, companyId: req.user.companyId });
  if (!task || !canViewTask(req.user, task, people)) throw new HttpError(404, 'Task not found.', 'not_found');
  return { task, people };
}

async function writeActivity(task, actorId, changes) {
  if (!changes.length) return;
  await TaskActivity.insertMany(changes.map((change) => ({
    companyId: task.companyId,
    taskId: task._id,
    actorId,
    action: change.action,
    previousValue: change.previousValue || '',
    newValue: change.newValue || '',
  })));
}

async function notifyUsers(companyId, recipientIds, { type, message, taskId, except }) {
  const ids = [...new Set(recipientIds.map(String))].filter((id) => id && id !== String(except || ''));
  if (!ids.length) return;
  await Notification.insertMany(ids.map((recipientId) => ({
    companyId,
    recipientId,
    type,
    message,
    taskId,
    read: false,
  })));
}

router.get('/', asyncHandler(async (req, res) => {
  const people = await peopleFor(req.user);
  const filter = scopeFilter(req.user, people);
  const andClauses = [];
  const { status, priority, assigneeId, department, q, sort, overdue, assignedTo, createdBy } = req.query;

  if (status) {
    andClauses.push({ status: String(status) });
  }
  if (priority) {
    andClauses.push({ priority: String(priority) });
  }
  if (assignedTo === 'me') {
    andClauses.push({ assigneeId: req.user._id });
  } else if (assigneeId) {
    if (!/^[a-f\d]{24}$/i.test(String(assigneeId))) {
      return res.json({ tasks: [] });
    }
    andClauses.push({ assigneeId: String(assigneeId) });
  }
  if (createdBy === 'me') {
    andClauses.push({ creatorId: req.user._id });
  }
  if (department) {
    const ids = people.filter((person) => person.department === String(department)).map((person) => person._id);
    andClauses.push({ assigneeId: { $in: ids } });
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(String(q).slice(0, 80)), 'i');
    andClauses.push({ $or: [{ title: pattern }, { description: pattern }] });
  }
  if (overdue === '1') {
    andClauses.push({
      dueDate: { $lt: todayISO(appTimeZone()) },
      status: { $nin: ['completed', 'cancelled'] },
    });
  }
  if (andClauses.length) {
    filter.$and = andClauses;
  }
  const sorts = {
    dueDate: { dueDate: 1, createdAt: -1 },
    priority: { priorityRank: 1, dueDate: 1 },
    status: { status: 1, dueDate: 1 },
    createdAt: { createdAt: -1 },
    title: { title: 1 },
    assignee: { assigneeId: 1, dueDate: 1 },
  };
  const tasks = await Task.find(filter).sort(sorts[sort] || sorts.dueDate).limit(300);
  res.json({ tasks: tasks.map((task) => presentTask(task, people)) });
}));

router.post('/', validate(taskCreateSchema), asyncHandler(async (req, res) => {
  if (req.user.role === 'employee') {
    throw new HttpError(403, 'Employees cannot assign tasks.', 'forbidden');
  }
  const people = await peopleFor(req.user);
  const assignee = people.find((person) => String(person._id) === req.valid.body.assigneeId);
  if (!assignee) throw new HttpError(400, 'Choose an assignee in your company.', 'invalid_assignee');
  if (!canAssignTo(req.user, assignee, people)) {
    throw new HttpError(403, 'You can only assign tasks inside your reporting scope.', 'forbidden');
  }
  const task = await Task.create({
    companyId: req.user.companyId,
    title: req.valid.body.title,
    description: req.valid.body.description || '',
    creatorId: req.user._id,
    assigneeId: assignee._id,
    priority: req.valid.body.priority,
    priorityRank: PRIORITY_RANK[req.valid.body.priority] || 3,
    dueDate: req.valid.body.dueDate,
    status: 'todo',
  });
  await writeActivity(task, req.user._id, [{
    action: 'created',
    newValue: `${task.title} → ${assignee.name}`,
  }]);
  await notifyUsers(req.user.companyId, [assignee._id], {
    type: 'task_assigned',
    message: `${req.user.name} assigned you “${task.title}”.`,
    taskId: task._id,
    except: req.user._id,
  });
  res.status(201).json({ task: { ...presentTask(task, people), permissions: permissions(req.user, task, people) } });
}));

router.get('/:id', validate(idSchema), asyncHandler(async (req, res) => {
  const { task, people } = await loadVisibleTask(req);
  const [comments, activity] = await Promise.all([
    Comment.find({ taskId: task._id, companyId: req.user.companyId }).sort({ createdAt: 1 }),
    TaskActivity.find({ taskId: task._id, companyId: req.user.companyId }).sort({ createdAt: 1 }),
  ]);
  res.json({
    task: { ...presentTask(task, people), permissions: permissions(req.user, task, people) },
    comments: comments.map((comment) => ({
      id: comment._id,
      content: comment.content,
      createdAt: comment.createdAt,
      author: brief(people.find((person) => String(person._id) === String(comment.authorId))),
    })),
    activity: activity.map((entry) => ({
      id: entry._id,
      action: entry.action,
      previousValue: entry.previousValue,
      newValue: entry.newValue,
      createdAt: entry.createdAt,
      actor: brief(people.find((person) => String(person._id) === String(entry.actorId))),
    })),
  });
}));

router.patch('/:id', validate(taskPatchSchema), asyncHandler(async (req, res) => {
  const { task, people } = await loadVisibleTask(req);
  const body = req.valid.body;
  const manageFields = ['title', 'description', 'assigneeId', 'priority', 'dueDate'].filter((field) => body[field] !== undefined);
  if (req.user.role === 'employee' && manageFields.length) {
    throw new HttpError(403, 'You can update progress and evidence on your own tasks, not assignment details.', 'forbidden');
  }
  if (manageFields.length && !canManageTask(req.user, task, people)) {
    throw new HttpError(403, 'You cannot edit this task.', 'forbidden');
  }
  const changes = [];
  if (body.title && body.title !== task.title) {
    changes.push({ action: 'title_changed', previousValue: task.title, newValue: body.title });
    task.title = body.title;
  }
  if (body.description !== undefined && body.description !== task.description) {
    changes.push({ action: 'description_changed', previousValue: task.description || '', newValue: body.description });
    task.description = body.description;
  }
  if (body.priority && body.priority !== task.priority) {
    changes.push({ action: 'priority_changed', previousValue: task.priority, newValue: body.priority });
    task.priority = body.priority;
    task.priorityRank = PRIORITY_RANK[body.priority];
  }
  if (body.dueDate && body.dueDate !== task.dueDate) {
    changes.push({ action: 'due_changed', previousValue: task.dueDate, newValue: body.dueDate });
    task.dueDate = body.dueDate;
  }
  if (body.assigneeId && String(body.assigneeId) !== String(task.assigneeId)) {
    const assignee = people.find((person) => String(person._id) === body.assigneeId);
    if (!assignee) throw new HttpError(400, 'Choose an assignee in your company.', 'invalid_assignee');
    if (!canAssignTo(req.user, assignee, people)) {
      throw new HttpError(403, 'You can only assign tasks inside your reporting scope.', 'forbidden');
    }
    const previous = people.find((person) => String(person._id) === String(task.assigneeId));
    changes.push({ action: 'reassigned', previousValue: previous?.name || '', newValue: assignee.name });
    task.assigneeId = assignee._id;
    await notifyUsers(req.user.companyId, [assignee._id], {
      type: 'task_assigned',
      message: `${req.user.name} reassigned “${task.title}” to you.`,
      taskId: task._id,
      except: req.user._id,
    });
  }
  if (body.status && body.status !== task.status) {
    const allowed = allowedStatuses(req.user, task, people);
    if (!allowed.includes(body.status)) {
      throw new HttpError(403, 'You cannot move this task to that status.', 'forbidden');
    }
    changes.push({ action: 'status_changed', previousValue: task.status, newValue: body.status });
    task.status = body.status;
    task.completedAt = body.status === 'completed' ? new Date() : null;
    await notifyUsers(req.user.companyId, [task.assigneeId, task.creatorId], {
      type: 'status_changed',
      message: `${req.user.name} moved “${task.title}” to ${body.status.replaceAll('_', ' ')}.`,
      taskId: task._id,
      except: req.user._id,
    });
  }
  if (body.evidenceUrl) {
    if (!permissions(req.user, task, people).canAddEvidence) {
      throw new HttpError(403, 'You cannot add evidence to this task.', 'forbidden');
    }
    if (!isHttpUrl(body.evidenceUrl)) throw new HttpError(400, 'Evidence must be an http or https link.', 'invalid_url');
    if ((task.evidenceLinks || []).length >= 8) throw new HttpError(400, 'This task already has 8 evidence links.', 'limit');
    task.evidenceLinks.push({
      url: body.evidenceUrl,
      label: body.evidenceLabel || body.evidenceUrl,
      addedBy: req.user._id,
      addedAt: new Date(),
    });
    changes.push({ action: 'evidence_added', newValue: body.evidenceLabel || body.evidenceUrl });
  }
  await task.save();
  await writeActivity(task, req.user._id, changes);
  const freshPeople = await peopleFor(req.user);
  res.json({ task: { ...presentTask(task, freshPeople), permissions: permissions(req.user, task, freshPeople) } });
}));

router.post('/:id/comments', validate(commentSchema), asyncHandler(async (req, res) => {
  const { task, people } = await loadVisibleTask(req);
  const comment = await Comment.create({
    companyId: req.user.companyId,
    taskId: task._id,
    authorId: req.user._id,
    content: req.valid.body.content,
  });
  await writeActivity(task, req.user._id, [{ action: 'comment_added', newValue: req.valid.body.content.slice(0, 180) }]);
  await notifyUsers(req.user.companyId, [task.assigneeId, task.creatorId], {
    type: 'comment',
    message: `${req.user.name} commented on “${task.title}”.`,
    taskId: task._id,
    except: req.user._id,
  });
  res.status(201).json({
    comment: {
      id: comment._id,
      content: comment.content,
      createdAt: comment.createdAt,
      author: brief(people.find((person) => String(person._id) === String(req.user._id))),
    },
  });
}));

export default router;
