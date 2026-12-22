import { HttpError } from './http.js';

export function descendantIds(people, rootId) {
  const children = new Map();
  for (const person of people) {
    const key = person.managerId ? String(person.managerId) : '';
    const list = children.get(key) || [];
    list.push(String(person._id));
    children.set(key, list);
  }
  const result = new Set();
  const stack = [...(children.get(String(rootId)) || [])];
  while (stack.length) {
    const id = stack.pop();
    if (result.has(id)) continue;
    result.add(id);
    for (const child of children.get(id) || []) stack.push(child);
  }
  return result;
}

export function directReportIds(people, rootId) {
  return new Set(
    people.filter((person) => person.managerId && String(person.managerId) === String(rootId)).map((person) => String(person._id)),
  );
}

export function reportingScope(actor, people) {
  if (actor.role === 'company_admin') return new Set(people.map((person) => String(person._id)));
  if (actor.role === 'manager') return descendantIds(people, actor._id);
  if (actor.role === 'team_lead') return directReportIds(people, actor._id);
  return new Set();
}

export function canAssignTo(actor, assignee, people) {
  if (!assignee || String(assignee.companyId) !== String(actor.companyId)) return false;
  if (!assignee.active) return false;
  if (actor.role === 'employee') return false;
  if (String(assignee._id) === String(actor._id)) return true;
  return reportingScope(actor, people).has(String(assignee._id));
}

export function canViewTask(actor, task, people) {
  if (String(task.companyId) !== String(actor.companyId)) return false;
  if (actor.role === 'company_admin') return true;
  if (String(task.assigneeId) === String(actor._id) || String(task.creatorId) === String(actor._id)) return true;
  return reportingScope(actor, people).has(String(task.assigneeId));
}

export function canManageTask(actor, task, people) {
  if (!canViewTask(actor, task, people)) return false;
  if (actor.role === 'employee') return false;
  if (actor.role === 'company_admin') return true;
  if (String(task.creatorId) === String(actor._id)) return true;
  return reportingScope(actor, people).has(String(task.assigneeId));
}

const EMPLOYEE_TRANSITIONS = {
  todo: ['in_progress'],
  in_progress: ['todo', 'in_review'],
  in_review: ['in_progress'],
  completed: [],
  cancelled: [],
};

export function allowedStatuses(actor, task, people) {
  if (actor.role === 'employee') {
    if (String(task.assigneeId) !== String(actor._id)) return [];
    return EMPLOYEE_TRANSITIONS[task.status] || [];
  }
  if (!canManageTask(actor, task, people)) return [];
  return ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'];
}

export function visibleUser(actor, person, people) {
  if (String(person.companyId) !== String(actor.companyId)) return false;
  if (actor.role === 'company_admin') return true;
  if (String(person._id) === String(actor._id)) return true;
  return reportingScope(actor, people).has(String(person._id));
}

export function createsCycle(people, userId, managerId) {
  if (!managerId) return false;
  if (String(userId) === String(managerId)) return true;
  const seen = new Set();
  let current = String(managerId);
  while (current) {
    if (current === String(userId) || seen.has(current)) return true;
    seen.add(current);
    const person = people.find((item) => String(item._id) === current);
    current = person?.managerId ? String(person.managerId) : '';
  }
  return false;
}

export function assertManagerChoice(people, managerId, { userId, companyId }) {
  if (!managerId) return null;
  const manager = people.find((person) => String(person._id) === String(managerId));
  if (!manager || String(manager.companyId) !== String(companyId)) {
    throw new HttpError(400, 'Choose a reporting manager from this company.', 'invalid_manager');
  }
  if (!manager.active) throw new HttpError(400, 'The reporting manager is inactive.', 'invalid_manager');
  if (manager.role === 'employee') {
    throw new HttpError(400, 'An employee cannot be a reporting manager.', 'invalid_manager');
  }
  if (userId && createsCycle(people, userId, managerId)) {
    throw new HttpError(400, 'That reporting line would create a cycle.', 'invalid_manager');
  }
  return manager;
}
