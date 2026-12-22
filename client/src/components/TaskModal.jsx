import { useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { formatRole, todayInputValue } from '../utils/format';
import { Alert, Modal, Spinner } from './UI';

export function TaskModal({ open, onClose, onCreated }) {
  const { toast } = useToast();
  const [assignees, setAssignees] = useState([]);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState(todayInputValue());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate(todayInputValue());
    setLoadingPeople(true);
    api('/api/employees?assignable=1')
      .then((data) => {
        const list = data.employees || [];
        setAssignees(list);
        setAssigneeId(list[0]?.id || '');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingPeople(false));
  }, [open]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (title.trim().length < 3) {
      setError('Enter a task title of at least 3 characters.');
      return;
    }
    if (!assigneeId) {
      setError('Select an assignee within your reporting scope.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api('/api/tasks', {
        method: 'POST',
        body: { title: title.trim(), description: description.trim(), assigneeId, priority, dueDate },
      });
      toast('Task created and assigned.', 'success');
      onCreated?.(data.task);
      onClose?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title="Create new task"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="create-task-form" className="btn btn-primary" disabled={submitting || loadingPeople || !assignees.length}>
            {submitting ? <Spinner size="sm" /> : null}
            Create task
          </button>
        </>
      }
    >
      <form id="create-task-form" onSubmit={handleSubmit} className="auth-form" style={{ gap: 14 }}>
        {error && <Alert type="error">{error}</Alert>}

        <div className="field">
          <label className="field-label" htmlFor="task-title">Task title *</label>
          <input
            id="task-title"
            className="input"
            placeholder="e.g., Reconcile Q4 purchase invoices"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="task-desc">Description</label>
          <textarea
            id="task-desc"
            className="textarea"
            placeholder="Add scope, checklist, or expected deliverables..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="task-assignee">Assign to *</label>
          {loadingPeople ? (
            <Spinner size="sm" label="Loading authorized team members..." />
          ) : (
            <select
              id="task-assignee"
              className="select"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              required
            >
              {assignees.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} — {formatRole(person.role)}{person.department ? ` (${person.department})` : ''}
                </option>
              ))}
            </select>
          )}
          <span className="field-hint">Only active employees within your reporting scope appear here.</span>
        </div>

        <div className="grid-equal-2">
          <div className="field">
            <label className="field-label" htmlFor="task-priority">Priority</label>
            <select id="task-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-due">Due date *</label>
            <input
              id="task-due"
              type="date"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
