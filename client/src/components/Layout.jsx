import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Users,
  Bell,
  Building2,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRole } from '../utils/format';
import { Avatar, ThemeToggle } from './UI';
import { CommandPalette } from './CommandPalette';
import { TaskModal } from './TaskModal';

const PAGE_TITLES = [
  { match: (p) => p === '/', title: 'Dashboard' },
  { match: (p) => p.startsWith('/tasks/'), title: 'Task Details' },
  { match: (p) => p.startsWith('/tasks'), title: 'Tasks' },
  { match: (p) => p.startsWith('/employees'), title: 'Employees' },
  { match: (p) => p.startsWith('/notifications'), title: 'Notifications' },
  { match: (p) => p.startsWith('/company'), title: 'Company & GST' },
  { match: (p) => p.startsWith('/settings'), title: 'Settings' },
];

export function Layout() {
  const { user, company, unreadCount, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = PAGE_TITLES.find((item) => item.match(location.pathname))?.title || 'Workspace';

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <NavLink to="/" className="brand-mark" style={{ fontSize: 16, textDecoration: 'none' }} onClick={closeSidebar}>
            <div className="brand-mark-box" style={{ width: 30, height: 30 }}>
              <CheckSquare size={16} strokeWidth={2.5} />
            </div>
            <span>taskflow</span>
          </NavLink>
          <button
            type="button"
            className="btn btn-ghost btn-icon sidebar-close-btn"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {company && (
          <div className="sidebar-company" title={company.legalName || company.tradeName}>
            <div className="sidebar-company-name">{company.tradeName || company.legalName}</div>
            <div className="sidebar-company-gstin mono">
              <ShieldCheck size={12} style={{ color: 'var(--success)', flexShrink: 0 }} />
              <span>{company.gstin}</span>
            </div>
          </div>
        )}

        <nav className="sidebar-nav">
          <div className="nav-label">Workspace</div>
          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/tasks" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <CheckSquare size={17} />
            <span>Tasks</span>
          </NavLink>
          <NavLink to="/employees" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <Users size={17} />
            <span>{user?.role === 'employee' ? 'My Team' : 'Employees'}</span>
          </NavLink>
          <NavLink to="/notifications" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <Bell size={17} />
            <span>Notifications</span>
            {unreadCount > 0 && <span className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </NavLink>

          <div className="nav-label">Organization</div>
          <NavLink to="/company" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <Building2 size={17} />
            <span>Company &amp; GST</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={closeSidebar}>
            <Settings size={17} />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <Avatar name={user?.name} seed={user?.id} size="md" />
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user?.name}</div>
            <div className="sidebar-user-role">{formatRole(user?.role)}</div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick jump menu"
            >
              <Search size={14} />
              <span className="cmd-trigger-label">Quick jump...</span>
              <span className="kbd">⌘K</span>
            </button>

            <ThemeToggle compact />

            <NavLink to="/notifications" className="btn btn-secondary btn-icon notif-trigger" aria-label="Notifications">
              <Bell size={16} />
              {unreadCount > 0 && <span className="notif-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </NavLink>

            <NavLink to="/settings" className="btn btn-ghost btn-sm" style={{ padding: '3px 8px' }}>
              <Avatar name={user?.name} seed={user?.id} size="sm" />
              <span className="topbar-user-name font-semibold" style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name?.split(' ')[0]}
              </span>
            </NavLink>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onCreateTask={() => setQuickTaskOpen(true)}
      />

      <TaskModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
        onCreated={(task) => {
          if (task?.id) navigate(`/tasks/${task.id}`);
        }}
      />
    </div>
  );
}
