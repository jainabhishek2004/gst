import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Building2, User, Lock } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { formatRole } from '../utils/format';
import { AuthShell } from '../components/AuthShell';
import { Alert, RoleBadge, Spinner } from '../components/UI';

export function InviteAcceptPage() {
  const { token } = useParams();
  const { refresh } = useAuth();
  const navigate = useNavigate();

  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    api(`/api/auth/invites/preview?token=${encodeURIComponent(token || '')}`)
      .then((data) => setInvite(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api('/api/employees/invites/accept', {
        method: 'POST',
        body: { token, name: name.trim(), password },
      });
      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Accept workspace invite</h2>
        {loading ? (
          <div style={{ padding: '24px 0', display: 'flex', justifyContent: 'center' }}>
            <Spinner label="Validating invitation link..." />
          </div>
        ) : !invite ? (
          <div className="auth-form mt-3">
            <Alert type="error">{error || 'This invite link is invalid or has expired.'}</Alert>
            <Link to="/login" className="btn btn-secondary btn-block">Go to sign in</Link>
          </div>
        ) : (
          <>
            <p className="auth-card-subtitle">
              You have been invited to join an existing company workspace.
            </p>

            <div className="review-item mb-3" style={{ marginBottom: 18 }}>
              <div className="flex items-center gap-2 font-semibold" style={{ marginBottom: 4 }}>
                <Building2 size={15} style={{ color: 'var(--primary)' }} />
                <span>{invite.companyName}</span>
              </div>
              <div className="text-xs text-muted">{invite.email}</div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <RoleBadge role={invite.role} />
                {invite.department && <span className="badge badge-low">{invite.department}</span>}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {error && <Alert type="error">{error}</Alert>}

              <div className="field">
                <label className="field-label" htmlFor="invite-name">Full name</label>
                <div className="input-with-icon">
                  <User size={16} className="icon-left" />
                  <input
                    id="invite-name"
                    type="text"
                    className="input"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="invite-password">Create password</label>
                <div className="input-with-icon">
                  <Lock size={16} className="icon-left" />
                  <input
                    id="invite-password"
                    type="password"
                    className="input"
                    placeholder="At least 8 characters (letters + numbers)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <span className="field-hint">Role assigned: {formatRole(invite.role)}</span>
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
                {submitting ? <Spinner size="sm" /> : null}
                Join workspace
              </button>
            </form>
          </>
        )}
      </div>
    </AuthShell>
  );
}
