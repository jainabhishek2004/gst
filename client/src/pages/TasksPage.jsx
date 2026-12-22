import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, ClipboardList, X, List, LayoutGrid } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { exportTasksCsv, formatDate, formatPriority, formatStatus } from '../utils/format';
import { Alert, Avatar, EmptyState, PriorityBadge, Spinner, StatusBadge } from '../components/UI';
import { TaskModal } from '../components/TaskModal';

const BOARD_COLUMNS = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'completed', label: 'Completed' },
];

export function TasksPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const canCreate = user?.role !== 'employee';

  const [tasks, setTasks] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [draggingTaskId, setDraggingTaskId] = useState('');
  const [dragOverStatus, setDragOverStatus] = useState('');
  const [movingTaskId, setMovingTaskId] = useState('');

  const tab = params.get('tab') || 'all';
  const view = params.get('view') === 'board' ? 'board' : 'table';
  const status = params.get('status') || '';
  const priority = params.get('priority') || '';
  const department = params.get('department') || '';
  const assigneeId = params.get('assigneeId') || '';
  const sort = params.get('sort') || 'dueDate';
  const q = params.get('q') || '';
  const [searchInput, setSearchInput] = useState(q);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  const updateParam = useCallback((key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== q) updateParam('q', searchInput.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput, q, updateParam]);

  useEffect(() => {
    api('/api/employees')
      .then((res) => setPeople(res.employees || []))
      .catch(() => {});
  }, []);

  const departments = useMemo(() => {
    return [...new Set(people.map((p) => p.department).filter(Boolean))].sort();
  }, [people]);

  const loadTasks = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (tab === 'assigned') qs.set('assignedTo', 'me');
      if (tab === 'created') qs.set('createdBy', 'me');
      if (tab === 'overdue') qs.set('overdue', '1');
      if (status) qs.set('status', status);
      if (priority) qs.set('priority', priority);
      if (department) qs.set('department', department);
      if (assigneeId) qs.set('assigneeId', assigneeId);
      if (q) qs.set('q', q);
      if (sort) qs.set('sort', sort);
      const data = await api(`/api/tasks?${qs.toString()}`);
      setTasks(data.tasks || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, status, priority, department, assigneeId, q, sort]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const activeChips = useMemo(() => {
    const list = [];
    if (status) list.push({ key: 'status', label: `Status: ${formatStatus(status)}` });
    if (priority) list.push({ key: 'priority', label: `Priority: ${formatPriority(priority)}` });
    if (department) list.push({ key: 'department', label: `Dept: ${department}` });
    if (assigneeId) {
      const person = people.find((p) => p.id === assigneeId);
      list.push({ key: 'assigneeId', label: `Assignee: ${person?.name || 'Selected'}` });
    }
    if (q) list.push({ key: 'q', label: `Search: "${q}"` });
    return list;
  }, [status, priority, department, assigneeId, q, people]);

  const hasFilters = Boolean(activeChips.length || tab !== 'all');
  const clearFilters = () => {
    setSearchInput('');
    setParams(view === 'board' ? { view: 'board' } : {});
  };

  const boardGroups = useMemo(() => {
    const groups = { todo: [], in_progress: [], in_review: [], completed: [], cancelled: [] };
    for (const task of tasks) {
      if (groups[task.status]) groups[task.status].push(task);
      else groups.todo.push(task);
    }
    return groups;
  }, [tasks]);

  const allowedBoardStatuses = (task) => {
    if (user?.role !== 'employee') return ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'];
    if (task.assignee?.id !== user?.id) return [];
    const transitions = {
      todo: ['in_progress'],
      in_progress: ['todo', 'in_review'],
      in_review: ['in_progress'],
      completed: [],
      cancelled: [],
    };
    return transitions[task.status] || [];
  };

  const moveTask = async (task, nextStatus) => {
    if (!task || task.status === nextStatus) return;
    if (!allowedBoardStatuses(task).includes(nextStatus)) {
      setError('You do not have permission to move this task to that status.');
      return;
    }
    const previousStatus = task.status;
    setError('');
    setMovingTaskId(task.id);
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: nextStatus } : item));
    try {
      await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: nextStatus } });
    } catch (err) {
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: previousStatus } : item));
      setError(err.message || 'Could not move this task. Please try again.');
    } finally {
      setMovingTaskId('');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Task Management</div>
          <h1>Tasks</h1>
          <p>Switch between structured table view and Kanban board across your authorized scope.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => exportTasksCsv(tasks)}
            disabled={tasks.length === 0}
          >
            <Download size={15} /> Export CSV
          </button>
          {canCreate && (
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={16} strokeWidth={2.5} /> New task
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="tabs" role="tablist" aria-label="Task views">
          {[
            { id: 'all', label: 'All tasks' },
            { id: 'assigned', label: 'Assigned to me' },
            { id: 'created', label: 'Created by me' },
            { id: 'overdue', label: 'Overdue' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`tab ${tab === item.id ? 'active' : ''}`}
              onClick={() => updateParam('tab', item.id === 'all' ? '' : item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="mono text-xs text-muted">
            {loading ? 'LOADING...' : `${tasks.length} ${tasks.length === 1 ? 'ITEM' : 'ITEMS'}`}
          </span>

          <div className="view-switch" role="group" aria-label="Layout mode">
            <button
              type="button"
              className={`view-switch-btn ${view === 'table' ? 'active' : ''}`}
              onClick={() => updateParam('view', '')}
              aria-pressed={view === 'table'}
            >
              <List size={14} /> Table
            </button>
            <button
              type="button"
              className={`view-switch-btn ${view === 'board' ? 'active' : ''}`}
              onClick={() => updateParam('view', 'board')}
              aria-pressed={view === 'board'}
            >
              <LayoutGrid size={14} /> Board
            </button>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-search input-with-icon">
          <Search size={15} className="icon-left" />
          <input
            type="search"
            className="input"
            placeholder="Search title or description..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search tasks"
          />
        </div>

        <select
          className="select filter-select"
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="in_review">In Review</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          className="select filter-select"
          value={priority}
          onChange={(e) => updateParam('priority', e.target.value)}
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {departments.length > 0 && (
          <select
            className="select filter-select"
            value={department}
            onChange={(e) => updateParam('department', e.target.value)}
            aria-label="Filter by department"
          >
            <option value="">All departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        )}

        {people.length > 1 && (
          <select
            className="select filter-select"
            value={assigneeId}
            onChange={(e) => updateParam('assigneeId', e.target.value)}
            aria-label="Filter by assignee"
          >
            <option value="">All assignees</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>{person.name}</option>
            ))}
          </select>
        )}

        <select
          className="select filter-select"
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
          aria-label="Sort tasks"
        >
          <option value="dueDate">Sort: Due date</option>
          <option value="priority">Sort: Priority</option>
          <option value="status">Sort: Status</option>
          <option value="createdAt">Sort: Newest</option>
          <option value="title">Sort: Title (A–Z)</option>
          <option value="assignee">Sort: Assignee</option>
        </select>

        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {activeChips.length > 0 && (
        <div className="active-chips" aria-label="Active filters">
          {activeChips.map((chip) => (
            <span key={chip.key} className="filter-chip">
              <span>{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label}`}
                onClick={() => {
                  if (chip.key === 'q') setSearchInput('');
                  updateParam(chip.key, '');
                }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {error && <Alert type="error">{error}</Alert>}

      {loading ? (
        <div className="card" style={{ padding: '56px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner label="Loading tasks..." />
        </div>
      ) : tasks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardList}
            title={hasFilters ? 'No matching tasks' : 'No tasks yet'}
            description={
              hasFilters
                ? 'Try adjusting your search or filter criteria.'
                : canCreate
                  ? 'Create a task to start tracking progress across your team.'
                  : 'Tasks assigned to you will show up here.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  Reset filters
                </button>
              ) : canCreate ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
                  <Plus size={14} /> Create task
                </button>
              ) : null
            }
          />
        </div>
      ) : view === 'board' ? (
        <>
          <div className="kanban-grid">
            {BOARD_COLUMNS.map((col) => {
              const items = boardGroups[col.id] || [];
              return (
                <section
                  key={col.id}
                  className={`kanban-col kanban-col-${col.id} ${dragOverStatus === col.id ? 'is-drag-over' : ''}`}
                  aria-label={col.label}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    if (dragOverStatus !== col.id) setDragOverStatus(col.id);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setDragOverStatus('');
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const taskId = event.dataTransfer.getData('text/plain') || draggingTaskId;
                    const task = tasks.find((item) => item.id === taskId);
                    setDragOverStatus('');
                    setDraggingTaskId('');
                    moveTask(task, col.id);
                  }}
                >
                  <div className="kanban-col-head">
                    <span>{col.label}</span>
                    <span className="kanban-count">{items.length}</span>
                  </div>
                  <div className="kanban-list">
                    {items.length === 0 ? (
                      <div className="kanban-empty">No tasks</div>
                    ) : (
                      items.map((task) => {
                        const allowed = allowedBoardStatuses(task);
                        const draggable = allowed.length > 0 && movingTaskId !== task.id;
                        return (
                          <article
                            key={task.id}
                            className={`kanban-card-item ${draggingTaskId === task.id ? 'is-dragging' : ''}`}
                            draggable={draggable}
                            onDragStart={(event) => {
                              if (!draggable) { event.preventDefault(); return; }
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', task.id);
                              setDraggingTaskId(task.id);
                            }}
                            onDragEnd={() => { setDraggingTaskId(''); setDragOverStatus(''); }}
                          >
                            <Link to={`/tasks/${task.id}`} className="kanban-card">
                              <div className="flex items-center gap-2 flex-wrap">
                                <PriorityBadge priority={task.priority} />
                                {task.overdue && <span className="badge badge-overdue">Overdue</span>}
                              </div>
                              <div className="kanban-card-title">{task.title}</div>
                              <div className="kanban-card-foot">
                                <div className="person-cell" style={{ gap: 6 }}>
                                  <Avatar name={task.assignee?.name} seed={task.assignee?.id} size="xs" />
                                  <span className="text-xs font-semibold" style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {task.assignee?.name?.split(' ')[0] || '—'}
                                  </span>
                                </div>
                                <span className="mono" style={{ fontSize: 11, color: task.overdue ? 'var(--danger)' : undefined, fontWeight: task.overdue ? 700 : 500 }}>
                                  {formatDate(task.dueDate)}
                                </span>
                              </div>
                            </Link>
                            <label className="kanban-move-control">
                              <span>{movingTaskId === task.id ? 'Saving…' : draggable ? 'Move to' : 'Status'}</span>
                              <select
                                value={task.status}
                                disabled={!draggable}
                                aria-label={`Move ${task.title} to status`}
                                onChange={(event) => moveTask(task, event.target.value)}
                              >
                                <option value={task.status}>{formatStatus(task.status)}</option>
                                {allowed.filter((nextStatus) => nextStatus !== task.status).map((nextStatus) => <option key={nextStatus} value={nextStatus}>{formatStatus(nextStatus)}</option>)}
                              </select>
                            </label>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {boardGroups.cancelled.length > 0 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">Cancelled ({boardGroups.cancelled.length})</div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateParam('view', '')}>
                  View in table
                </button>
              </div>
              <div className="card-body flex flex-wrap gap-2">
                {boardGroups.cancelled.map((task) => (
                  <Link key={task.id} to={`/tasks/${task.id}`} className="btn btn-secondary btn-sm">
                    {task.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card">
          <div className="table-wrap desktop-table">
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Assignee</th>
                  <th>Department</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task.id}>
                    <td style={{ maxWidth: 340 }}>
                      <Link to={`/tasks/${task.id}`} className="table-row-link">
                        {task.title}
                      </Link>
                      {task.overdue && (
                        <div style={{ marginTop: 5 }}>
                          <span className="badge badge-overdue">Overdue</span>
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="person-cell">
                        <Avatar name={task.assignee?.name} seed={task.assignee?.id} size="sm" />
                        <span className="person-name">{task.assignee?.name || '—'}</span>
                      </div>
                    </td>
                    <td className="text-muted">{task.assignee?.department || '—'}</td>
                    <td><PriorityBadge priority={task.priority} /></td>
                    <td><StatusBadge status={task.status} /></td>
                    <td
                      className="mono text-xs"
                      style={{
                        whiteSpace: 'nowrap',
                        color: task.overdue ? 'var(--danger)' : 'var(--text-secondary)',
                        fontWeight: task.overdue ? 700 : 500,
                      }}
                    >
                      {formatDate(task.dueDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-cards">
            {tasks.map((task) => (
              <Link key={task.id} to={`/tasks/${task.id}`} className="task-mobile-card">
                <div className="task-mobile-title">{task.title}</div>
                <div className="task-mobile-badges">
                  <StatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                  {task.overdue && <span className="badge badge-overdue">Overdue</span>}
                </div>
                <div className="task-mobile-meta">
                  <span>{task.assignee?.name || '—'}{task.assignee?.department ? ` · ${task.assignee.department}` : ''}</span>
                  <span className="mono" style={{ color: task.overdue ? 'var(--danger)' : undefined, fontWeight: task.overdue ? 700 : 400 }}>
                    Due {formatDate(task.dueDate)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <TaskModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={loadTasks} />
    </>
  );
}
