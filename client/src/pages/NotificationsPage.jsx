import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Check } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';
import { Alert, EmptyState, Spinner } from '../components/UI';

export function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/dashboard/notifications');
      setItems(data.notifications || []);
      setUnreadCount(data.unread || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markOne = async (id) => {
    try {
      await api(`/api/dashboard/notifications/${id}/read`, { method: 'POST' });
      setItems((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        setUnreadCount(next.filter((n) => !n.read).length);
        return next;
      });
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const markAll = async () => {
    try {
      await api('/api/dashboard/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      toast('All notifications marked as read.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const unread = items.filter((n) => !n.read).length;
  const visible = filter === 'unread' ? items.filter((n) => !n.read) : items;

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Inbox</div>
          <h1>Notifications</h1>
          <p>{unread > 0 ? `${unread} unread update${unread === 1 ? '' : 's'}` : 'You are all caught up.'}</p>
        </div>
        {unread > 0 && (
          <button type="button" className="btn btn-secondary" onClick={markAll}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>

      {items.length > 0 && (
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={filter === 'all'} className={`tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
            All ({items.length})
          </button>
          <button type="button" role="tab" aria-selected={filter === 'unread'} className={`tab ${filter === 'unread' ? 'active' : ''}`} onClick={() => setFilter('unread')}>
            Unread ({unread})
          </button>
        </div>
      )}

      {error && <Alert type="error">{error}</Alert>}

      <div className="card">
        {loading ? (
          <div style={{ padding: '44px 0', display: 'flex', justifyContent: 'center' }}>
            <Spinner label="Loading notifications..." />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? 'No unread updates' : 'No notifications yet'}
            description={
              filter === 'unread'
                ? 'Everything has been reviewed.'
                : 'Task assignments, status updates, and comments will appear here.'
            }
          />
        ) : (
          <div>
            {visible.map((item) => (
              <div key={item.id} className={`notif-item ${item.read ? '' : 'unread'}`}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: item.read ? 500 : 700, color: 'var(--text)', fontSize: 13.5 }}>
                    {item.taskId ? (
                      <Link to={`/tasks/${item.taskId}`} onClick={() => !item.read && markOne(item.id)} style={{ color: 'inherit' }}>
                        {item.message}
                      </Link>
                    ) : (
                      item.message
                    )}
                  </div>
                  <div className="mono text-xs text-muted" style={{ marginTop: 5 }}>
                    {formatDateTime(item.createdAt)}
                  </div>
                </div>
                {!item.read && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markOne(item.id)}>
                    <Check size={14} /> Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
