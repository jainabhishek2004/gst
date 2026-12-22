import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Send,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Plus,
  ArrowRight,
  ArrowUpRight,
  Users,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatRole, formatShortToday } from '../utils/format';
import { Alert, Avatar, EmptyState, PriorityBadge, RoleBadge, Spinner, StatusBadge } from '../components/UI';
import { TaskModal } from '../components/TaskModal';

export function DashboardPage() {
  const { user, manager } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const canCreate = user?.role !== 'employee';

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api('/api/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div style={{ padding: '48px 0', display: 'flex', justifyContent: 'center' }}>
        <Spinner label="Loading dashboard metrics..." />
      </div>
    );
  }

  const counts = data?.counts || {
    assignedToMe: 0,
    createdByMe: 0,
    overdue: 0,
    inProgress: 0,
    completed: 0,
    total: 0,
    completionRate: 0,
  };
  const team = data?.team || [];
  const departments = data?.departments || [];
  const recent = data?.recent || [];

  const totalForBar = Math.max(counts.total, 1);
  const openOther = Math.max(counts.total - counts.completed - counts.inProgress, 0);
  const completedPct = Math.round((counts.completed / totalForBar) * 100);
  const progressPct = Math.round((counts.inProgress / totalForBar) * 100);
  const remainingPct = Math.max(100 - completedPct - progressPct, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">{formatShortToday()}</div>
          <h1>Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p>
            {formatRole(user?.role)}
            {user?.department ? ` · ${user.department}` : ''}
            {manager ? ` · Reports to ${manager.name}` : ''}
          </p>
        </div>
        <div className="page-actions">
          <Link to="/tasks" className="btn btn-secondary">
            View tasks
          </Link>
          {canCreate && (
            <button type="button" className="btn btn-primary" onClick={() => setTaskModalOpen(true)}>
              <Plus size={16} strokeWidth={2.5} /> New task
            </button>
          )}
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <section className="kpi-grid" aria-label="Task summary metrics">
        <Link to="/tasks?tab=assigned" className="kpi-card kpi-card-1">
          <div className="kpi-top">
            <span className="kpi-label">Assigned</span>
            <span className="kpi-icon kpi-icon-1">
              <ClipboardList size={16} strokeWidth={2.2} />
            </span>
          </div>
          <div className="kpi-value">{counts.assignedToMe}</div>
          <div className="kpi-foot">
            <span>In your queue</span>
            <ArrowUpRight size={14} />
          </div>
        </Link>

        <Link to="/tasks?tab=created" className="kpi-card kpi-card-2">
          <div className="kpi-top">
            <span className="kpi-label">Created</span>
            <span className="kpi-icon kpi-icon-2">
              <Send size={15} strokeWidth={2.2} />
            </span>
          </div>
          <div className="kpi-value">{counts.createdByMe}</div>
          <div className="kpi-foot">
            <span>Initiated by you</span>
            <ArrowUpRight size={14} />
          </div>
        </Link>

        <Link to="/tasks?tab=overdue" className={`kpi-card kpi-card-3 ${counts.overdue > 0 ? 'has-alert' : ''}`}>
          <div className="kpi-top">
            <span className="kpi-label">Overdue</span>
            <span className="kpi-icon kpi-icon-3">
              <AlertTriangle size={16} strokeWidth={2.2} />
            </span>
          </div>
          <div className="kpi-value" style={counts.overdue > 0 ? { color: 'var(--danger)' } : undefined}>
            {counts.overdue}
          </div>
          <div className="kpi-foot">
            <span>Past due &amp; open</span>
            <ArrowUpRight size={14} />
          </div>
        </Link>

        <Link to="/tasks?status=in_progress" className="kpi-card kpi-card-4">
          <div className="kpi-top">
            <span className="kpi-label">In progress</span>
            <span className="kpi-icon kpi-icon-4">
              <Clock size={16} strokeWidth={2.2} />
            </span>
          </div>
          <div className="kpi-value">{counts.inProgress}</div>
          <div className="kpi-foot">
            <span>Active &amp; review</span>
            <ArrowUpRight size={14} />
          </div>
        </Link>

        <Link to="/tasks?status=completed" className="kpi-card kpi-card-5">
          <div className="kpi-top">
            <span className="kpi-label">Completed</span>
            <span className="kpi-icon kpi-icon-5">
              <CheckCircle2 size={16} strokeWidth={2.2} />
            </span>
          </div>
          <div className="kpi-value">{counts.completed}</div>
          <div className="kpi-foot">
            <span>{counts.completionRate}% rate</span>
            <ArrowUpRight size={14} />
          </div>
        </Link>
      </section>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Recent task activity</div>
              <div className="card-subtitle">Latest updates across your authorized scope</div>
            </div>
            <Link to="/tasks" className="btn btn-ghost btn-sm">
              All tasks <ArrowRight size={14} />
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No tasks yet"
              description={canCreate ? 'Create your first task and assign it to your team.' : 'Tasks assigned to you will appear here.'}
              action={
                canCreate ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setTaskModalOpen(true)}>
                    <Plus size={14} /> Create task
                  </button>
                ) : null
              }
            />
          ) : (
            <>
              <div className="table-wrap desktop-table">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Assignee</th>
                      <th>Status</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((task) => (
                      <tr key={task.id}>
                        <td style={{ maxWidth: 270 }}>
                          <Link to={`/tasks/${task.id}`} className="table-row-link">
                            {task.title}
                          </Link>
                          <div className="flex items-center gap-2" style={{ marginTop: 5 }}>
                            <PriorityBadge priority={task.priority} />
                            {task.overdue && <span className="badge badge-overdue">Overdue</span>}
                          </div>
                        </td>
                        <td>
                          <div className="person-cell">
                            <Avatar name={task.assignee?.name} seed={task.assignee?.id} size="sm" />
                            <span className="text-sm font-semibold">{task.assignee?.name || '—'}</span>
                          </div>
                        </td>
                        <td><StatusBadge status={task.status} /></td>
                        <td
                          className="mono text-xs"
                          style={{
                            whiteSpace: 'nowrap',
                            color: task.overdue ? 'var(--danger)' : 'var(--text-muted)',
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
                {recent.map((task) => (
                  <Link key={task.id} to={`/tasks/${task.id}`} className="task-mobile-card">
                    <div className="task-mobile-title">{task.title}</div>
                    <div className="task-mobile-badges">
                      <StatusBadge status={task.status} />
                      <PriorityBadge priority={task.priority} />
                      {task.overdue && <span className="badge badge-overdue">Overdue</span>}
                    </div>
                    <div className="task-mobile-meta">
                      <span>{task.assignee?.name || '—'}</span>
                      <span className="mono">Due {formatDate(task.dueDate)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Workload &amp; completion</div>
              <div className="card-subtitle tabular">
                {counts.completed} of {counts.total} tasks completed ({counts.completionRate}%)
              </div>
            </div>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <div className="dept-row-head">
                <span className="dept-name">Distribution</span>
                <span className="dept-meta">{counts.total} total</span>
              </div>
              <div className="dist-bar" role="img" aria-label={`${completedPct}% completed, ${progressPct}% in progress, ${remainingPct}% other open`}>
                {counts.completed > 0 && (
                  <div className="dist-seg" style={{ width: `${completedPct}%`, background: 'var(--success-btn-bg)' }} />
                )}
                {counts.inProgress > 0 && (
                  <div className="dist-seg" style={{ width: `${progressPct}%`, background: 'var(--primary)' }} />
                )}
                {openOther > 0 && (
                  <div className="dist-seg" style={{ width: `${remainingPct}%`, background: 'var(--surface-muted)' }} />
                )}
              </div>
              <div className="dist-legend">
                <span className="dist-legend-item">
                  <span className="dist-swatch" style={{ background: 'var(--success-btn-bg)' }} />
                  Done ({counts.completed})
                </span>
                <span className="dist-legend-item">
                  <span className="dist-swatch" style={{ background: 'var(--primary)' }} />
                  Active ({counts.inProgress})
                </span>
                <span className="dist-legend-item">
                  <span className="dist-swatch" style={{ background: 'var(--surface-muted)' }} />
                  Queued ({openOther})
                </span>
              </div>
            </div>

            {user?.role !== 'employee' ? (
              departments.length === 0 ? (
                <p className="text-sm text-muted">Add employees with departments to track departmental progress.</p>
              ) : (
                <div className="dept-list">
                  {departments.map((dept) => {
                    const total = dept.assigned + dept.completed;
                    const pct = total > 0 ? Math.round((dept.completed / total) * 100) : 0;
                    return (
                      <div key={dept.department}>
                        <div className="dept-row-head">
                          <span className="dept-name">{dept.department}</span>
                          <span className="dept-meta">
                            {dept.completed}/{total} · {pct}%
                            {dept.overdue > 0 ? ` · ${dept.overdue}!` : ''}
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill blue" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="review-item">
                <div className="review-label">Your reporting manager</div>
                <div className="review-val">
                  {manager ? (
                    <div className="person-cell mt-2">
                      <Avatar name={manager.name} seed={manager.id} size="sm" />
                      <div>
                        <div className="person-name">{manager.name}</div>
                        <div className="person-sub">{formatRole(manager.role)} · {manager.email}</div>
                      </div>
                    </div>
                  ) : (
                    'No reporting manager assigned yet.'
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {user?.role !== 'employee' && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Team workload</div>
              <div className="card-subtitle">Live task distribution across active members in your reporting scope</div>
            </div>
            <Link to="/employees" className="btn btn-secondary btn-sm">
              <Users size={14} /> Directory
            </Link>
          </div>
          {team.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No direct reports yet"
              description="Employees assigned to report to you will show up with their workload metrics here."
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Open</th>
                    <th>In Progress</th>
                    <th>Completed</th>
                    <th>Overdue</th>
                    <th style={{ width: 150 }}>Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {team.map((row) => {
                    const rowTotal = row.assigned + row.completed;
                    const rowPct = rowTotal > 0 ? Math.round((row.completed / rowTotal) * 100) : 0;
                    return (
                      <tr key={row.userId}>
                        <td>
                          <Link to={`/tasks?assigneeId=${row.userId}`} className="person-cell" style={{ color: 'inherit', textDecoration: 'none' }}>
                            <Avatar name={row.name} seed={row.userId} size="sm" />
                            <span className="person-name">{row.name}</span>
                          </Link>
                        </td>
                        <td><RoleBadge role={row.role} /></td>
                        <td className="text-muted">{row.department || '—'}</td>
                        <td className="mono font-semibold">{row.assigned}</td>
                        <td className="mono">{row.inProgress}</td>
                        <td className="mono font-semibold">{row.completed}</td>
                        <td>
                          {row.overdue > 0 ? (
                            <span className="badge badge-overdue">{row.overdue}</span>
                          ) : (
                            <span className="mono text-muted">0</span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="progress-track" style={{ flex: 1 }}>
                              <div className="progress-fill success" style={{ width: `${rowPct}%` }} />
                            </div>
                            <span className="mono text-xs text-muted" style={{ minWidth: 32, textAlign: 'right' }}>{rowPct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <TaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} onCreated={load} />
    </>
  );
}
