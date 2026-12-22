import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Link2,
  MessageSquare,
  Send,
  Pencil,
  Check,
  X,
  Clock,
  Copy,
} from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import {
  ACTION_LABELS,
  formatDate,
  formatDateTime,
  formatPriority,
  formatStatus,
} from '../utils/format';
import {
  Alert,
  Avatar,
  ConfirmDialog,
  PriorityBadge,
  Spinner,
  StatusBadge,
} from '../components/UI';

const LIFECYCLE_STEPS = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'completed', label: 'Completed' },
];

export function TaskDetailPage() {
  const { id } = useParams();
  const { toast } = useToast();

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [assignables, setAssignables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [evUrl, setEvUrl] = useState('');
  const [evLabel, setEvLabel] = useState('');
  const [addingEv, setAddingEv] = useState(false);

  const [confirmCancel, setConfirmCancel] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api(`/api/tasks/${id}`);
      setTask(data.task);
      setComments(data.comments || []);
      setActivity(data.activity || []);
      setEditTitle(data.task.title);
      setEditDesc(data.task.description || '');
      if (data.task.permissions?.canManage) {
        api('/api/employees?assignable=1')
          .then((res) => setAssignables(res.employees || []))
          .catch(() => {});
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const patchTask = async (body, successMsg) => {
    setBusy(true);
    setError('');
    try {
      await api(`/api/tasks/${id}`, { method: 'PATCH', body });
      toast(successMsg || 'Task updated.', 'success');
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const ok = await patchTask({ title: editTitle.trim(), description: editDesc.trim() }, 'Task details saved.');
    if (ok) setEditing(false);
  };

  const handleStatusChange = async (nextStatus) => {
    if (nextStatus === 'cancelled') {
      setConfirmCancel(true);
      return;
    }
    await patchTask({ status: nextStatus }, `Moved to ${formatStatus(nextStatus)}.`);
  };

  const submitComment = async () => {
    if (!commentText.trim() || postingComment) return;
    setPostingComment(true);
    try {
      await api(`/api/tasks/${id}/comments`, { method: 'POST', body: { content: commentText.trim() } });
      setCommentText('');
      toast('Comment posted.', 'success');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    await submitComment();
  };

  const handleEvidence = async (e) => {
    e.preventDefault();
    if (!evUrl.trim()) return;
    setAddingEv(true);
    try {
      await api(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: { evidenceUrl: evUrl.trim(), evidenceLabel: evLabel.trim() || evUrl.trim() },
      });
      setEvUrl('');
      setEvLabel('');
      toast('Evidence link attached.', 'success');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setAddingEv(false);
    }
  };

  const copyShareLink = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      toast('Task link copied.', 'success');
    });
  };

  if (loading) {
    return (
      <div style={{ padding: '48px 0', display: 'flex', justifyContent: 'center' }}>
        <Spinner label="Loading task details..." />
      </div>
    );
  }

  if (!task) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Link to="/tasks" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={14} /> Back to tasks
        </Link>
        <Alert type="error">{error || 'Task not found or you do not have permission to view it.'}</Alert>
      </div>
    );
  }

  const perms = task.permissions || { canManage: false, canComment: true, canAddEvidence: false, allowedStatuses: [] };
  const currentStepIdx = LIFECYCLE_STEPS.findIndex((s) => s.id === task.status);

  return (
    <>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Link to="/tasks" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} /> Tasks
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={copyShareLink}>
            <Copy size={14} /> Copy link
          </button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {task.overdue && <span className="badge badge-overdue">Overdue</span>}
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="task-detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Main Task Card */}
          <div className="card">
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {editing ? (
                <form onSubmit={handleSaveEdit} className="auth-form" style={{ gap: 12 }}>
                  <div className="field">
                    <label className="field-label" htmlFor="edit-title">Title</label>
                    <input
                      id="edit-title"
                      className="input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                      minLength={3}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="edit-desc">Description</label>
                    <textarea
                      id="edit-desc"
                      className="textarea"
                      rows={5}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                      <Check size={14} /> Save changes
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>
                      <X size={14} /> Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <h2 style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.25 }}>{task.title}</h2>
                    {perms.canManage && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
                        <Pencil size={13} /> Edit
                      </button>
                    )}
                  </div>
                  <p style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
                    {task.description || 'No description provided.'}
                  </p>
                </>
              )}

              {/* Visual Lifecycle Stepper */}
              <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                <div className="meta-label" style={{ marginBottom: 10 }}>Workflow status</div>
                <div className="status-stepper" role="group" aria-label="Task lifecycle status">
                  {LIFECYCLE_STEPS.map((step, idx) => {
                    const isCurrent = task.status === step.id;
                    const isReached = currentStepIdx >= 0 && idx < currentStepIdx;
                    const canTransition = !isCurrent && perms.allowedStatuses.includes(step.id);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        className={`status-step ${isCurrent ? 'current' : isReached ? 'reached' : ''}`}
                        disabled={busy || !canTransition}
                        onClick={() => handleStatusChange(step.id)}
                        title={canTransition ? `Move to ${step.label}` : step.label}
                      >
                        {isReached ? <Check size={13} strokeWidth={2.5} /> : null}
                        <span>{step.label}</span>
                      </button>
                    );
                  })}
                </div>

                {perms.allowedStatuses.includes('cancelled') && task.status !== 'cancelled' && (
                  <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      disabled={busy}
                      onClick={() => handleStatusChange('cancelled')}
                    >
                      Cancel task
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Evidence Links */}
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title flex items-center gap-2">
                  <Link2 size={16} /> Evidence &amp; attachments
                </div>
                <div className="card-subtitle">Share proof of work links (up to 8 per task)</div>
              </div>
              <span className="mono text-xs text-muted">{task.evidenceLinks?.length || 0}/8</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {task.evidenceLinks?.length > 0 ? (
                <div className="evidence-list">
                  {task.evidenceLinks.map((item, idx) => (
                    <div key={`${item.url}-${idx}`} className="evidence-item">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 font-semibold"
                        style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}
                      >
                        <ExternalLink size={14} style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                      </a>
                      <span className="mono text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>
                        {formatDate(item.addedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">No evidence links added yet.</p>
              )}

              {perms.canAddEvidence && (task.evidenceLinks?.length || 0) < 8 && (
                <form onSubmit={handleEvidence} className="grid-equal-2" style={{ gap: 10, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
                  <input
                    type="url"
                    className="input"
                    placeholder="https://drive.google.com/..."
                    value={evUrl}
                    onChange={(e) => setEvUrl(e.target.value)}
                    required
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="input"
                      placeholder="Label (optional)"
                      value={evLabel}
                      onChange={(e) => setEvLabel(e.target.value)}
                    />
                    <button type="submit" className="btn btn-secondary btn-sm" disabled={addingEv}>
                      {addingEv ? <Spinner size="sm" /> : 'Add'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Comments */}
          <div className="card">
            <div className="card-header">
              <div className="card-title flex items-center gap-2">
                <MessageSquare size={16} /> Comments
              </div>
              <span className="mono text-xs text-muted">{comments.length}</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {comments.length === 0 ? (
                <p className="text-sm text-muted">No comments yet. Start the discussion below.</p>
              ) : (
                <div className="comment-list">
                  {comments.map((comment) => (
                    <div key={comment.id} className="comment-item">
                      <Avatar name={comment.author?.name} seed={comment.author?.id} size="sm" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="comment-head">
                          <span className="comment-author">{comment.author?.name || 'User'}</span>
                          <span className="comment-time">{formatDateTime(comment.createdAt)}</span>
                        </div>
                        <div className="comment-text">{comment.content}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {perms.canComment && (
                <form onSubmit={handleComment} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <textarea
                    className="textarea"
                    rows={3}
                    placeholder="Write an update or question... (Ctrl+Enter to post)"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        submitComment();
                      }
                    }}
                    maxLength={2000}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">Press <span className="kbd">⌘/Ctrl + Enter</span> to send</span>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={postingComment || !commentText.trim()}>
                      {postingComment ? <Spinner size="sm" /> : <Send size={14} />}
                      Post comment
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Metadata + Activity */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Details</div>
            </div>
            <div className="card-body">
              <div className="meta-list">
                <div className="meta-item">
                  <span className="meta-label">Assignee</span>
                  {perms.canManage && assignables.length > 0 ? (
                    <select
                      className="select"
                      value={task.assignee?.id || ''}
                      disabled={busy}
                      onChange={(e) => patchTask({ assigneeId: e.target.value }, 'Task reassigned.')}
                    >
                      {assignables.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="person-cell">
                      <Avatar name={task.assignee?.name} seed={task.assignee?.id} size="sm" />
                      <div>
                        <div className="person-name">{task.assignee?.name || '—'}</div>
                        <div className="person-sub">{task.assignee?.department || '—'}</div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="meta-item">
                  <span className="meta-label">Priority</span>
                  {perms.canManage ? (
                    <select
                      className="select"
                      value={task.priority}
                      disabled={busy}
                      onChange={(e) => patchTask({ priority: e.target.value }, `Priority set to ${formatPriority(e.target.value)}.`)}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  ) : (
                    <PriorityBadge priority={task.priority} />
                  )}
                </div>

                <div className="meta-item">
                  <span className="meta-label">Due Date</span>
                  {perms.canManage ? (
                    <input
                      type="date"
                      className="input mono"
                      value={task.dueDate}
                      disabled={busy}
                      onChange={(e) => patchTask({ dueDate: e.target.value }, 'Due date updated.')}
                    />
                  ) : (
                    <span className="meta-value mono" style={task.overdue ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>
                      {formatDate(task.dueDate)}{task.overdue ? ' (Overdue)' : ''}
                    </span>
                  )}
                </div>

                <div className="meta-item">
                  <span className="meta-label">Created by</span>
                  <div className="person-cell">
                    <Avatar name={task.creator?.name} seed={task.creator?.id} size="sm" />
                    <span className="meta-value font-semibold">{task.creator?.name || '—'}</span>
                  </div>
                </div>

                <div className="meta-item">
                  <span className="meta-label">Created</span>
                  <span className="meta-value mono text-xs">{formatDateTime(task.createdAt)}</span>
                </div>

                {task.completedAt && (
                  <div className="meta-item">
                    <span className="meta-label">Completed</span>
                    <span className="meta-value mono text-xs" style={{ color: 'var(--success)', fontWeight: 700 }}>
                      {formatDateTime(task.completedAt)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title flex items-center gap-2">
                <Clock size={16} /> Activity timeline
              </div>
            </div>
            <div className="card-body">
              {activity.length === 0 ? (
                <p className="text-sm text-muted">No recorded activity yet.</p>
              ) : (
                <div className="timeline">
                  {activity.map((entry) => (
                    <div key={entry.id} className="timeline-item">
                      <span className="timeline-dot" aria-hidden="true" />
                      <div className="timeline-body">
                        <div className="timeline-text">
                          <strong>{entry.actor?.name || 'User'}</strong> {ACTION_LABELS[entry.action] || entry.action}
                          {entry.previousValue && entry.newValue ? (
                            <>: <span className="text-muted">{entry.previousValue.replaceAll('_', ' ')}</span> → <strong>{entry.newValue.replaceAll('_', ' ')}</strong></>
                          ) : entry.newValue ? (
                            <>: <span>{entry.newValue.replaceAll('_', ' ')}</span></>
                          ) : null}
                        </div>
                        <div className="timeline-time">{formatDateTime(entry.createdAt)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this task?"
        message="Cancelled tasks are removed from active workload and overdue tracking. You can reopen it later if needed."
        confirmLabel="Cancel task"
        confirmVariant="danger"
        loading={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={async () => {
          setConfirmCancel(false);
          await patchTask({ status: 'cancelled' }, 'Task cancelled.');
        }}
      />
    </>
  );
}
