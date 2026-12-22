import { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle, Square, Minus } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { avatarColor, avatarTextColor, formatPriority, formatRole, formatStatus, initials } from '../utils/format';

export function Avatar({ name, seed, size = 'md' }) {
  return (
    <span
      className={`avatar avatar-${size}`}
      style={{
        background: avatarColor(seed || name),
        color: avatarTextColor(seed || name),
      }}
      aria-hidden="true"
    >
      {initials(name).toUpperCase()}
    </span>
  );
}

export function ThemeToggle({ compact = false }) {
  const { theme, setTheme } = useTheme();
  return (
    <div className="theme-toggle" role="group" aria-label="Switch visual theme">
      <button
        type="button"
        className={`theme-toggle-btn ${theme === 'neobrutalism' ? 'active' : ''}`}
        onClick={() => setTheme('neobrutalism')}
        aria-pressed={theme === 'neobrutalism'}
        title="Neobrutalism theme"
      >
        <Square size={11} strokeWidth={2.5} aria-hidden="true" />
        <span>{compact ? 'Neo' : 'Neobrutal'}</span>
      </button>
      <button
        type="button"
        className={`theme-toggle-btn ${theme === 'minimal' ? 'active' : ''}`}
        onClick={() => setTheme('minimal')}
        aria-pressed={theme === 'minimal'}
        title="Minimalism theme"
      >
        <Minus size={12} strokeWidth={2.5} aria-hidden="true" />
        <span>{compact ? 'Min' : 'Minimal'}</span>
      </button>
    </div>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="badge-dot" aria-hidden="true" />
      {formatStatus(status)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return <span className={`badge badge-${priority}`}>{formatPriority(priority)}</span>;
}

export function RoleBadge({ role }) {
  return <span className={`badge badge-role-${role}`}>{formatRole(role)}</span>;
}

export function Alert({ type = 'info', children }) {
  const Icon = type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : type === 'warning' ? AlertTriangle : Info;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={16} />
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

export function Spinner({ size = 'md', label }) {
  return (
    <span className="flex items-center gap-2" role="status" aria-live="polite">
      <span className={`spinner ${size === 'sm' ? 'spinner-sm' : ''}`} />
      {label ? <span className="text-muted text-sm">{label}</span> : null}
    </span>
  );
}

export function LoadingScreen({ label = 'Loading workspace...' }) {
  return (
    <div className="loading-screen">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state-icon" aria-hidden="true">
          <Icon size={22} />
        </div>
      )}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, width = 520 }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="modal" style={{ maxWidth: width }}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', confirmVariant = 'danger', loading, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onCancel}
      title={title}
      width={440}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button type="button" className={`btn btn-${confirmVariant}`} onClick={onConfirm} disabled={loading}>
            {loading ? <Spinner size="sm" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>{message}</p>
    </Modal>
  );
}
