import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  AlertTriangle,
  Clock,
  Users,
  Bell,
  Building2,
  Settings,
  Plus,
  Palette,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function CommandPalette({ open, onClose, onCreateTask }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  const canCreate = user?.role !== 'employee';

  const commands = useMemo(() => {
    const items = [
      ...(canCreate
        ? [
            {
              id: 'new-task',
              group: 'Actions',
              label: 'Create new task',
              hint: 'New',
              icon: Plus,
              run: () => onCreateTask?.(),
            },
          ]
        : []),
      {
        id: 'nav-dashboard',
        group: 'Navigate',
        label: 'Dashboard',
        hint: '/',
        icon: LayoutDashboard,
        run: () => navigate('/'),
      },
      {
        id: 'nav-tasks',
        group: 'Navigate',
        label: 'All tasks',
        hint: '/tasks',
        icon: CheckSquare,
        run: () => navigate('/tasks'),
      },
      {
        id: 'nav-assigned',
        group: 'Quick Filters',
        label: 'Tasks assigned to me',
        hint: 'Queue',
        icon: CheckSquare,
        run: () => navigate('/tasks?tab=assigned'),
      },
      {
        id: 'nav-overdue',
        group: 'Quick Filters',
        label: 'Overdue tasks',
        hint: 'Alert',
        icon: AlertTriangle,
        run: () => navigate('/tasks?tab=overdue'),
      },
      {
        id: 'nav-review',
        group: 'Quick Filters',
        label: 'Tasks in review',
        hint: 'Filter',
        icon: Clock,
        run: () => navigate('/tasks?status=in_review'),
      },
      {
        id: 'nav-employees',
        group: 'Navigate',
        label: user?.role === 'employee' ? 'My Team' : 'Employees & Hierarchy',
        hint: '/employees',
        icon: Users,
        run: () => navigate('/employees'),
      },
      {
        id: 'nav-notifications',
        group: 'Navigate',
        label: 'Notifications',
        hint: '/notifications',
        icon: Bell,
        run: () => navigate('/notifications'),
      },
      {
        id: 'nav-company',
        group: 'Navigate',
        label: 'Company & GST Profile',
        hint: '/company',
        icon: Building2,
        run: () => navigate('/company'),
      },
      {
        id: 'nav-settings',
        group: 'Navigate',
        label: 'Account Settings',
        hint: '/settings',
        icon: Settings,
        run: () => navigate('/settings'),
      },
      {
        id: 'theme-neo',
        group: 'Theme',
        label: 'Switch to Neobrutal theme',
        hint: theme === 'neobrutalism' ? 'Active' : 'Apply',
        icon: Palette,
        run: () => setTheme('neobrutalism'),
      },
      {
        id: 'theme-min',
        group: 'Theme',
        label: 'Switch to Minimal theme',
        hint: theme === 'minimal' ? 'Active' : 'Apply',
        icon: Palette,
        run: () => setTheme('minimal'),
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q),
    );
  }, [canCreate, navigate, onCreateTask, query, setTheme, theme, user?.role]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (commands.length ? (prev + 1) % commands.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) => (commands.length ? (prev - 1 + commands.length) % commands.length : 0));
      } else if (event.key === 'Enter' && commands[activeIndex]) {
        event.preventDefault();
        commands[activeIndex].run();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, commands, activeIndex, onClose]);

  if (!open) return null;

  let lastGroup = '';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="modal cmd-modal" style={{ maxWidth: 520 }}>
        <div className="cmd-input-wrap">
          <Search size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder="Jump to page, filter tasks, or switch theme..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search commands"
          />
          <span className="kbd">ESC</span>
        </div>

        <div className="cmd-list" role="listbox">
          {commands.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No commands match &ldquo;{query}&rdquo;
            </div>
          ) : (
            commands.map((cmd, idx) => {
              const Icon = cmd.icon;
              const showGroup = cmd.group !== lastGroup;
              lastGroup = cmd.group;
              return (
                <div key={cmd.id}>
                  {showGroup && <div className="cmd-group-label">{cmd.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`cmd-item ${idx === activeIndex ? 'selected' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      cmd.run();
                      onClose?.();
                    }}
                  >
                    <Icon size={16} />
                    <span>{cmd.label}</span>
                    <span className="cmd-item-hint">{cmd.hint}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
