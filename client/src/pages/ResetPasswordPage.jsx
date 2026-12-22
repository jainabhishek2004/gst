import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { api } from '../api';
import { AuthShell } from '../components/AuthShell';
import { Alert, Spinner } from '../components/UI';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!token) {
      setError('Reset token is missing from the link.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Choose a new password</h2>
        <p className="auth-card-subtitle">Use at least 8 characters with both letters and numbers.</p>

        {done ? (
          <div className="auth-form">
            <Alert type="success">Your password has been updated. You can now sign in with your new password.</Alert>
            <Link to="/login" className="btn btn-primary btn-lg btn-block">Go to sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {error && <Alert type="error">{error}</Alert>}
            {!token && <Alert type="warning">This link is missing a valid reset token. Request a new one.</Alert>}

            <div className="field">
              <label className="field-label" htmlFor="reset-pw">New password</label>
              <div className="input-with-icon">
                <Lock size={16} className="icon-left" />
                <input
                  id="reset-pw"
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="reset-pw2">Confirm password</label>
              <div className="input-with-icon">
                <Lock size={16} className="icon-left" />
                <input
                  id="reset-pw2"
                  type="password"
                  className="input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting || !token}>
              {submitting ? <Spinner size="sm" /> : null}
              Update password
            </button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
