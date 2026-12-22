import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { AuthShell } from '../components/AuthShell';
import { Alert, Spinner } from '../components/UI';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Reset your password</h2>
        <p className="auth-card-subtitle">Enter your account email and we will generate a one-hour password reset link.</p>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <Alert type="error">{error}</Alert>}
          {result && (
            <Alert type="success">
              <div>{result.message}</div>
              {result.resetUrl && (
                <div className="mt-2" style={{ wordBreak: 'break-all' }}>
                  <strong>Development reset link:</strong>{' '}
                  <a href={result.resetUrl}>{result.resetUrl}</a>
                </div>
              )}
            </Alert>
          )}

          <div className="field">
            <label className="field-label" htmlFor="forgot-email">Work email</label>
            <div className="input-with-icon">
              <Mail size={16} className="icon-left" />
              <input
                id="forgot-email"
                type="email"
                className="input"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
            {submitting ? <Spinner size="sm" /> : null}
            Send reset link
          </button>
        </form>

        <div className="auth-footer">
          <Link to="/login" className="inline-flex items-center gap-2 font-semibold">
            <ArrowLeft size={14} /> Back to sign in
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
