import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Mail,
  Search,
  Users,
  GitBranch,
  Copy,
  Trash2,
  Pencil,
  UserX,
  UserCheck,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatRole } from '../utils/format';
import {
  Alert,
  Avatar,
  ConfirmDialog,
  EmptyState,
  Modal,
  RoleBadge,
  Spinner,
} from '../components/UI';

function TreeNode({ node, byManager }) {
  const kids = byManager.get(node.id) || [];
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="tree-node-wrap">
      <div className="tree-node" style={{ opacity: node.active ? 1 : 0.6 }}>
        <div className="person-cell">
          {kids.length > 0 && (
            <button
              type="button"
              className="tree-toggle"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? `Collapse ${node.name}'s reports` : `Expand ${node.name}'s reports`}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          )}
          <Avatar name={node.name} seed={node.id} size="md" />
          <div>
            <div className="person-name">{node.name}</div>
            <div className="person-sub">{node.email}{node.department ? ` · ${node.department}` : ''}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {kids.length > 0 && (
            <span className="mono text-xs text-muted">{kids.length} direct</span>
          )}
          <RoleBadge role={node.role} />
          {!node.active && <span className="badge badge-inactive">Inactive</span>}
        </div>
      </div>
      {kids.length > 0 && expanded && (
        <div className="tree-children">
          {kids.map((child) => (
            <TreeNode key={child.id} node={child} byManager={byManager} />
          ))}
        </div>
      )}
    </div>
  );
}

function employeeFormError(err) {
  if (Array.isArray(err.details) && err.details.length) {
    const labels = { name: 'Full name', email: 'Work email', password: 'Temporary password', role: 'Role', department: 'Department', managerId: 'Reporting manager' };
    return err.details.map(({ path, message }) => {
      const field = String(path || '').split('.').at(-1);
      return `${labels[field] || 'Form'}: ${message}`;
    }).join(' ');
  }
  return err.message;
}

export function EmployeesPage() {
  const { user, manager } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'company_admin';

  const [employees, setEmployees] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('table');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '', role: 'employee', department: '', managerId: '' });
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', role: 'employee', department: '', managerId: '' });
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [createdInviteUrl, setCreatedInviteUrl] = useState('');

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'employee', department: '', managerId: '', newPassword: '' });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [empData, invData] = await Promise.all([
        api('/api/employees'),
        isAdmin ? api('/api/employees/invites') : Promise.resolve({ invites: [] }),
      ]);
      setEmployees(empData.employees || []);
      setInvites(invData.invites || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const activeCount = employees.filter((e) => e.active).length;
    const leadersCount = employees.filter((e) => e.active && e.role !== 'employee').length;
    const deptCount = new Set(employees.map((e) => e.department).filter(Boolean)).size;
    return { total: employees.length, active: activeCount, leaders: leadersCount, depts: deptCount };
  }, [employees]);

  const managerOptions = useMemo(() => {
    return employees.filter((e) => e.active && e.role !== 'employee');
  }, [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((person) => {
      if (roleFilter && person.role !== roleFilter) return false;
      if (q && !`${person.name} ${person.email} ${person.department}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [employees, search, roleFilter]);

  const byManager = useMemo(() => {
    const map = new Map();
    const ids = new Set(employees.map((e) => e.id));
    for (const emp of employees) {
      const key = emp.managerId && ids.has(emp.managerId) ? emp.managerId : '__root__';
      const list = map.get(key) || [];
      list.push(emp);
      map.set(key, list);
    }
    return map;
  }, [employees]);

  const managerName = (id) => employees.find((e) => e.id === id)?.name || '—';

  const handleAdd = async (e) => {
    e.preventDefault();
    setAddError('');
    setAddBusy(true);
    try {
      await api('/api/employees', {
        method: 'POST',
        body: { ...addForm, managerId: addForm.managerId || null },
      });
      toast('Employee added to workspace.', 'success');
      setAddOpen(false);
      setAddForm({ name: '', email: '', password: '', role: 'employee', department: '', managerId: '' });
      load();
    } catch (err) {
      setAddError(employeeFormError(err));
    } finally {
      setAddBusy(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteError('');
    setCreatedInviteUrl('');
    setInviteBusy(true);
    try {
      const data = await api('/api/employees/invites', {
        method: 'POST',
        body: { ...inviteForm, managerId: inviteForm.managerId || null },
      });
      setCreatedInviteUrl(data.url);
      toast('Invitation created.', 'success');
      load();
    } catch (err) {
      setInviteError(employeeFormError(err));
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRevokeInvite = async (inviteId) => {
    try {
      await api(`/api/employees/invites/${inviteId}`, { method: 'DELETE' });
      toast('Invitation revoked.', 'info');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setEditError('');
    setEditForm({
      name: emp.name,
      role: emp.role,
      department: emp.department || '',
      managerId: emp.managerId || '',
      newPassword: '',
    });
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setEditError('');
    setEditBusy(true);
    try {
      const body = {
        name: editForm.name.trim(),
        role: editForm.role,
        department: editForm.department.trim(),
        managerId: editForm.managerId || null,
      };
      if (editForm.newPassword) body.newPassword = editForm.newPassword;
      await api(`/api/employees/${editing.id}`, { method: 'PATCH', body });
      toast('Employee updated.', 'success');
      setEditing(null);
      load();
    } catch (err) {
      setEditError(employeeFormError(err));
    } finally {
      setEditBusy(false);
    }
  };

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    setToggleBusy(true);
    try {
      const endpoint = toggleTarget.active
        ? `/api/employees/${toggleTarget.id}/deactivate`
        : `/api/employees/${toggleTarget.id}/reactivate`;
      await api(endpoint, { method: 'POST' });
      toast(toggleTarget.active ? 'Employee deactivated.' : 'Employee reactivated.', 'success');
      setToggleTarget(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setToggleBusy(false);
    }
  };

  const copyText = (text) => {
    navigator.clipboard?.writeText(text).then(() => toast('Invite link copied.', 'success'));
  };

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Organization</div>
          <h1>{isAdmin ? 'Employees & Hierarchy' : user?.role === 'employee' ? 'My Team' : 'Team Directory'}</h1>
          <p>
            {isAdmin
              ? 'Manage employees, roles, departments, invitations, and reporting lines.'
              : 'Members visible within your authorized reporting hierarchy.'}
          </p>
        </div>
        {isAdmin && (
          <div className="page-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setCreatedInviteUrl('');
                setInviteError('');
                setInviteForm({ email: '', role: 'employee', department: '', managerId: '' });
                setInviteOpen(true);
              }}
            >
              <Mail size={15} /> Invite
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setAddError('');
                setAddOpen(true);
              }}
            >
              <UserPlus size={15} strokeWidth={2.5} /> Add employee
            </button>
          </div>
        )}
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {user?.role !== 'employee' && (
        <section className="stat-strip" aria-label="Team summary">
          <div className="stat-pill">
            <span className="stat-pill-label">Total members</span>
            <span className="stat-pill-val">{stats.total}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">Active</span>
            <span className="stat-pill-val">{stats.active}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">Leads &amp; Admins</span>
            <span className="stat-pill-val">{stats.leaders}</span>
          </div>
          <div className="stat-pill">
            <span className="stat-pill-label">Departments</span>
            <span className="stat-pill-val">{stats.depts}</span>
          </div>
        </section>
      )}

      {user?.role === 'employee' && manager && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Your reporting manager</div>
          </div>
          <div className="card-body">
            <div className="person-cell">
              <Avatar name={manager.name} seed={manager.id} size="md" />
              <div>
                <div className="person-name">{manager.name}</div>
                <div className="person-sub">{formatRole(manager.role)} · {manager.email}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'table'} className={`tab ${view === 'table' ? 'active' : ''}`} onClick={() => setView('table')}>
            Directory ({employees.length})
          </button>
          {user?.role !== 'employee' && (
            <button type="button" role="tab" aria-selected={view === 'tree'} className={`tab ${view === 'tree' ? 'active' : ''}`} onClick={() => setView('tree')}>
              <GitBranch size={13} /> Hierarchy Tree
            </button>
          )}
        </div>
      </div>

      {view === 'table' && (
        <div className="filter-bar">
          <div className="filter-search input-with-icon">
            <Search size={15} className="icon-left" />
            <input
              type="search"
              className="input"
              placeholder="Search name, email, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="select filter-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All roles</option>
            <option value="company_admin">Company Admin</option>
            <option value="manager">Manager</option>
            <option value="team_lead">Team Lead</option>
            <option value="employee">Employee</option>
          </select>
        </div>
      )}

      <div className="card">
        {loading ? (
          <div style={{ padding: '44px 0', display: 'flex', justifyContent: 'center' }}>
            <Spinner label="Loading directory..." />
          </div>
        ) : view === 'tree' ? (
          <div className="card-body">
            {(byManager.get('__root__') || []).length === 0 ? (
              <EmptyState icon={GitBranch} title="No hierarchy data" description="Add employees to visualize your organization tree." />
            ) : (
              <div className="tree-root">
                {(byManager.get('__root__') || []).map((root) => (
                  <TreeNode key={root.id} node={root} byManager={byManager} />
                ))}
              </div>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Users} title="No matching employees" description="Try another search query or add a new employee." />
        ) : (
          <>
            <div className="table-wrap desktop-table">
              <table className="table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Reports to</th>
                    <th>Status</th>
                    {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((person) => (
                    <tr key={person.id} style={{ opacity: person.active ? 1 : 0.65 }}>
                      <td>
                        <div className="person-cell">
                          <Avatar name={person.name} seed={person.id} size="sm" />
                          <div>
                            <div className="person-name">{person.name}</div>
                            <div className="person-sub">{person.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><RoleBadge role={person.role} /></td>
                      <td className="text-muted">{person.department || '—'}</td>
                      <td className="text-muted">{person.managerId ? managerName(person.managerId) : '—'}</td>
                      <td>
                        <span className={`badge ${person.active ? 'badge-active' : 'badge-inactive'}`}>
                          {person.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(person)} title="Edit employee">
                            <Pencil size={14} /> Edit
                          </button>
                          {person.id !== user.id && (
                            <button
                              type="button"
                              className={`btn btn-sm ${person.active ? 'btn-ghost' : 'btn-secondary'}`}
                              onClick={() => setToggleTarget(person)}
                              style={person.active ? { color: 'var(--danger)' } : undefined}
                            >
                              {person.active ? <UserX size={14} /> : <UserCheck size={14} />}
                              {person.active ? 'Deactivate' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards">
              {filtered.map((person) => (
                <div key={person.id} className="task-mobile-card" style={{ opacity: person.active ? 1 : 0.65 }}>
                  <div className="person-cell">
                    <Avatar name={person.name} seed={person.id} size="md" />
                    <div>
                      <div className="person-name">{person.name}</div>
                      <div className="person-sub">{person.email}</div>
                    </div>
                  </div>
                  <div className="task-mobile-badges">
                    <RoleBadge role={person.role} />
                    <span className={`badge ${person.active ? 'badge-active' : 'badge-inactive'}`}>
                      {person.active ? 'Active' : 'Inactive'}
                    </span>
                    {person.department && <span className="badge badge-low">{person.department}</span>}
                  </div>
                  <div className="text-xs text-muted">Reports to: {person.managerId ? managerName(person.managerId) : '—'}</div>
                  {isAdmin && (
                    <div className="flex gap-2 mt-2">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(person)}>Edit</button>
                      {person.id !== user.id && (
                        <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setToggleTarget(person)}>
                          {person.active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {isAdmin && invites.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Pending invitations ({invites.length})</div>
              <div className="card-subtitle">Invites expire automatically after 7 days</div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Expires</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((inv) => (
                  <tr key={inv.id}>
                    <td className="font-semibold">{inv.email}</td>
                    <td><RoleBadge role={inv.role} /></td>
                    <td className="text-muted">{inv.department || '—'}</td>
                    <td className="mono text-xs text-muted">{formatDate(inv.expiresAt)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleRevokeInvite(inv.id)}>
                        <Trash2 size={14} /> Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={addBusy ? undefined : () => setAddOpen(false)}
        title="Add employee"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAddOpen(false)} disabled={addBusy}>Cancel</button>
            <button type="submit" form="add-emp-form" className="btn btn-primary" disabled={addBusy}>
              {addBusy ? <Spinner size="sm" /> : null} Add employee
            </button>
          </>
        }
      >
        <form id="add-emp-form" onSubmit={handleAdd} className="auth-form" style={{ gap: 13 }}>
          {addError && <Alert type="error">{addError}</Alert>}
          <div className="field">
            <label className="field-label" htmlFor="add-name">Full name *</label>
            <input id="add-name" className="input" value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="add-email">Work email *</label>
            <input id="add-email" type="email" className="input" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="add-pw">Temporary password *</label>
            <input id="add-pw" type="password" className="input" placeholder="At least 8 characters" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} aria-describedby="add-pw-hint" required />
            <span id="add-pw-hint" className="field-hint">Use 8–100 characters with at least one letter and one number.</span>
          </div>
          <div className="grid-equal-2">
            <div className="field">
              <label className="field-label" htmlFor="add-role">Role</label>
              <select id="add-role" className="select" value={addForm.role} onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}>
                <option value="employee">Employee</option>
                <option value="team_lead">Team Lead</option>
                <option value="manager">Manager</option>
                <option value="company_admin">Company Admin</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="add-dept">Department</label>
              <input id="add-dept" className="input" placeholder="e.g., Compliance" value={addForm.department} onChange={(e) => setAddForm({ ...addForm, department: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="add-mgr">Reporting manager</label>
            <select id="add-mgr" className="select" value={addForm.managerId} onChange={(e) => setAddForm({ ...addForm, managerId: e.target.value })}>
              <option value="">None (top-level)</option>
              {managerOptions.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({formatRole(m.role)})</option>
              ))}
            </select>
            <span className="field-hint">Optional. Choose an active manager, team lead, or admin to place this employee in the reporting tree.</span>
          </div>
        </form>
      </Modal>

      {/* Invite Employee Modal */}
      <Modal
        open={inviteOpen}
        onClose={inviteBusy ? undefined : () => setInviteOpen(false)}
        title="Invite employee"
        footer={
          createdInviteUrl ? (
            <button type="button" className="btn btn-primary" onClick={() => setInviteOpen(false)}>Done</button>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(false)} disabled={inviteBusy}>Cancel</button>
              <button type="submit" form="inv-emp-form" className="btn btn-primary" disabled={inviteBusy}>
                {inviteBusy ? <Spinner size="sm" /> : null} Create invite link
              </button>
            </>
          )
        }
      >
        {createdInviteUrl ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Alert type="success">
              Invitation created! Share this link with your employee so they can join your workspace directly.
            </Alert>
            <div className="flex gap-2">
              <input className="input mono" readOnly value={createdInviteUrl} />
              <button type="button" className="btn btn-secondary" onClick={() => copyText(createdInviteUrl)}>
                <Copy size={15} /> Copy
              </button>
            </div>
          </div>
        ) : (
          <form id="inv-emp-form" onSubmit={handleInvite} className="auth-form" style={{ gap: 13 }}>
            {inviteError && <Alert type="error">{inviteError}</Alert>}
            <div className="field">
              <label className="field-label" htmlFor="inv-email">Employee email *</label>
              <input id="inv-email" type="email" className="input" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required />
            </div>
            <div className="grid-equal-2">
              <div className="field">
                <label className="field-label" htmlFor="inv-role">Role</label>
                <select id="inv-role" className="select" value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
                  <option value="employee">Employee</option>
                  <option value="team_lead">Team Lead</option>
                  <option value="manager">Manager</option>
                  <option value="company_admin">Company Admin</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="inv-dept">Department</label>
                <input id="inv-dept" className="input" value={inviteForm.department} onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="inv-mgr">Reporting manager</label>
              <select id="inv-mgr" className="select" value={inviteForm.managerId} onChange={(e) => setInviteForm({ ...inviteForm, managerId: e.target.value })}>
                <option value="">None (top-level)</option>
                {managerOptions.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({formatRole(m.role)})</option>
                ))}
              </select>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={editBusy ? undefined : () => setEditing(null)}
        title={`Edit ${editing?.name || 'employee'}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)} disabled={editBusy}>Cancel</button>
            <button type="submit" form="edit-emp-form" className="btn btn-primary" disabled={editBusy}>
              {editBusy ? <Spinner size="sm" /> : null} Save changes
            </button>
          </>
        }
      >
        <form id="edit-emp-form" onSubmit={handleEdit} className="auth-form" style={{ gap: 13 }}>
          {editError && <Alert type="error">{editError}</Alert>}
          <div className="field">
            <label className="field-label" htmlFor="ed-name">Full name</label>
            <input id="ed-name" className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
          </div>
          <div className="grid-equal-2">
            <div className="field">
              <label className="field-label" htmlFor="ed-role">Role</label>
              <select id="ed-role" className="select" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                <option value="employee">Employee</option>
                <option value="team_lead">Team Lead</option>
                <option value="manager">Manager</option>
                <option value="company_admin">Company Admin</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ed-dept">Department</label>
              <input id="ed-dept" className="input" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ed-mgr">Reporting manager</label>
            <select id="ed-mgr" className="select" value={editForm.managerId} onChange={(e) => setEditForm({ ...editForm, managerId: e.target.value })}>
              <option value="">None (top-level)</option>
              {managerOptions
                .filter((m) => m.id !== editing?.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({formatRole(m.role)})</option>
                ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ed-pw">Reset password (optional)</label>
            <input id="ed-pw" type="password" className="input" placeholder="Leave blank to keep current password" value={editForm.newPassword} onChange={(e) => setEditForm({ ...editForm, newPassword: e.target.value })} />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.active ? `Deactivate ${toggleTarget?.name}?` : `Reactivate ${toggleTarget?.name}?`}
        message={
          toggleTarget?.active
            ? 'They will no longer be able to sign in or receive new task assignments. Their task history stays intact.'
            : 'They will regain access to the company workspace with their existing role and reporting line.'
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Reactivate'}
        confirmVariant={toggleTarget?.active ? 'danger' : 'success'}
        loading={toggleBusy}
        onCancel={() => setToggleTarget(null)}
        onConfirm={handleToggleActive}
      />
    </>
  );
}
