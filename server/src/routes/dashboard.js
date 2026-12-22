import { Router } from 'express';
import { User, Task, Notification } from '../models.js';
import { asyncHandler } from '../http.js';
import { requireAuth, requireCompany } from '../middleware.js';
import { reportingScope } from '../hierarchy.js';
import { appTimeZone } from '../config.js';
import { todayISO } from '../utils.js';
import { presentTask } from './tasks.js';

const router = Router();
router.use(requireAuth, requireCompany);

function isOpen(task) {
  return !['completed', 'cancelled'].includes(task.status);
}

router.get('/', asyncHandler(async (req, res) => {
  const people = await User.find({ companyId: req.user.companyId });
  const today = todayISO(appTimeZone());
  const scopeIds = reportingScope(req.user, people);
  const filter = req.user.role === 'company_admin'
    ? { companyId: req.user.companyId }
    : {
      companyId: req.user.companyId,
      $or: [{ assigneeId: req.user._id }, { creatorId: req.user._id }, { assigneeId: { $in: [...scopeIds] } }],
    };
  const tasks = await Task.find(filter).sort({ updatedAt: -1 }).limit(1000);
  const overdue = (task) => isOpen(task) && task.dueDate < today;
  const teamIds = req.user.role === 'employee' ? [] : [...scopeIds];
  const team = teamIds.map((id) => {
    const person = people.find((item) => String(item._id) === id);
    const assigned = tasks.filter((task) => String(task.assigneeId) === id);
    return {
      userId: id,
      name: person?.name || 'Former employee',
      role: person?.role || '',
      department: person?.department || '',
      active: Boolean(person?.active),
      assigned: assigned.filter(isOpen).length,
      inProgress: assigned.filter((task) => task.status === 'in_progress' || task.status === 'in_review').length,
      completed: assigned.filter((task) => task.status === 'completed').length,
      overdue: assigned.filter(overdue).length,
    };
  }).filter((row) => row.active);
  const departments = new Map();
  for (const row of team) {
    const key = row.department || 'Unassigned';
    const current = departments.get(key) || { department: key, assigned: 0, inProgress: 0, completed: 0, overdue: 0 };
    current.assigned += row.assigned;
    current.inProgress += row.inProgress;
    current.completed += row.completed;
    current.overdue += row.overdue;
    departments.set(key, current);
  }
  const totalCountable = tasks.filter((task) => task.status !== 'cancelled').length;
  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  res.json({
    counts: {
      assignedToMe: tasks.filter((task) => String(task.assigneeId) === String(req.user._id) && isOpen(task)).length,
      createdByMe: tasks.filter((task) => String(task.creatorId) === String(req.user._id) && task.status !== 'cancelled').length,
      overdue: tasks.filter(overdue).length,
      inProgress: tasks.filter((task) => task.status === 'in_progress' || task.status === 'in_review').length,
      completed: completedCount,
      total: totalCountable,
      completionRate: totalCountable > 0 ? Math.round((completedCount / totalCountable) * 100) : 0,
    },
    team,
    departments: [...departments.values()],
    recent: tasks.slice(0, 6).map((task) => presentTask(task, people)),
  });
}));

router.get('/notifications', asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ companyId: req.user.companyId, recipientId: req.user._id }).sort({ createdAt: -1 }).limit(50);
  const unread = notifications.filter((item) => !item.read).length;
  res.json({
    unread,
    notifications: notifications.map((item) => ({
      id: item._id,
      type: item.type,
      message: item.message,
      taskId: item.taskId,
      read: item.read,
      createdAt: item.createdAt,
    })),
  });
}));

router.post('/notifications/:id/read', asyncHandler(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id || '')) {
    return res.status(400).json({ message: 'Invalid notification id.', code: 'invalid_id' });
  }
  const notification = await Notification.findOne({ _id: req.params.id, companyId: req.user.companyId, recipientId: req.user._id });
  if (!notification) return res.status(404).json({ message: 'Notification not found.', code: 'not_found' });
  notification.read = true;
  await notification.save();
  res.json({ ok: true });
}));

router.post('/notifications/read-all', asyncHandler(async (req, res) => {
  await Notification.updateMany({ companyId: req.user.companyId, recipientId: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
}));

export default router;
