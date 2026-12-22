export const ROLE_LABELS = {
  company_admin: 'Company Admin',
  manager: 'Manager',
  team_lead: 'Team Lead',
  employee: 'Employee',
};

export const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const PRIORITY_LABELS = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const ACTION_LABELS = {
  created: 'created this task',
  title_changed: 'updated the title',
  description_changed: 'updated the description',
  priority_changed: 'changed priority',
  due_changed: 'updated due date',
  reassigned: 'reassigned the task',
  status_changed: 'changed status',
  evidence_added: 'added evidence',
  comment_added: 'commented',
};

export function formatRole(role) {
  return ROLE_LABELS[role] || role || 'Unknown';
}

export function formatStatus(status) {
  return STATUS_LABELS[status] || status || '';
}

export function formatPriority(priority) {
  return PRIORITY_LABELS[priority] || priority || '';
}

export function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
}

const AVATAR_COLORS = [
  { bg: '#FFDC58', fg: '#000000' },
  { bg: '#88AAEE', fg: '#000000' },
  { bg: '#A3E635', fg: '#000000' },
  { bg: '#FF9191', fg: '#000000' },
  { bg: '#C4B5FD', fg: '#000000' },
  { bg: '#FDBA74', fg: '#000000' },
  { bg: '#7DD3FC', fg: '#000000' },
];
export function avatarColor(seed) {
  const s = String(seed || '');
  let sum = 0;
  for (let i = 0; i < s.length; i += 1) sum += s.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length].bg;
}

export function avatarTextColor(seed) {
  const s = String(seed || '');
  let sum = 0;
  for (let i = 0; i < s.length; i += 1) sum += s.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length].fg;
}

export function formatShortToday() {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export function formatDate(value) {
  if (!value) return '—';
  const str = String(value);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str);
  const date = dateOnly ? new Date(`${str}T00:00:00`) : new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function todayInputValue() {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const GSTIN_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function checkGstinClient(raw) {
  const value = String(raw || '').trim().toUpperCase();
  if (!value) return { valid: false, reason: 'Enter a 15-character GSTIN.' };
  if (value.length !== 15) return { valid: false, reason: `${value.length}/15 characters entered.` };
  if (!GSTIN_PATTERN.test(value)) return { valid: false, reason: 'GSTIN format does not match the official pattern.' };
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const code = GSTIN_ALPHABET.indexOf(value[i]);
    if (code < 0) return { valid: false, reason: 'Invalid character in GSTIN.' };
    const product = code * ((i % 2) + 1);
    sum += Math.floor(product / 36) + (product % 36);
  }
  const expected = GSTIN_ALPHABET[(36 - (sum % 36)) % 36];
  if (value[14] !== expected) return { valid: false, reason: 'GSTIN checksum digit is invalid.' };
  return { valid: true, value };
}

export function exportTasksCsv(tasks) {
  const escape = (val) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
  };
  const header = ['Title', 'Status', 'Priority', 'Overdue', 'Due Date', 'Assignee', 'Department', 'Creator', 'Created At'];
  const rows = tasks.map((task) => [
    task.title,
    formatStatus(task.status),
    formatPriority(task.priority),
    task.overdue ? 'Yes' : 'No',
    task.dueDate,
    task.assignee?.name || '',
    task.assignee?.department || '',
    task.creator?.name || '',
    formatDate(task.createdAt),
  ]);
  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tasks-${todayInputValue()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
