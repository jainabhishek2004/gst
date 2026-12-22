import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { Alert, Spinner } from '../components/UI';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@demo-taskflow.local' },
  { label: 'Manager', email: 'manager@demo-taskflow.local' },
  { label: 'Team Lead', email: 'lead@demo-taskflow.local' },
  { label: 'Employee', email: 'employee@demo-taskflow.local' },
];

export function LoginPage() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      await refresh();
      if (data.user.registrationPending || !data.user.companyId) {
        navigate('/register-company', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <div className="login-form-kicker">YOUR WORKSPACE</div>
        <h2>Welcome back.</h2>
        <p className="auth-card-subtitle">Sign in and pick up where your team left off.</p>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <Alert type="error">{error}</Alert>}

          <div className="field">
            <label className="field-label" htmlFor="login-email">Work email</label>
            <div className="input-with-icon">
              <Mail size={16} className="icon-left" />
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@company.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <div className="flex items-center justify-between">
              <label className="field-label" htmlFor="login-password">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold">Forgot password?</Link>
            </div>
            <div className="input-with-icon">
              <Lock size={16} className="icon-left" />
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                className="input"
                placeholder="••••••••"
                autoComplete="current-password"
                style={{ paddingRight: 38 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-right"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
            {submitting ? <Spinner size="sm" /> : null}
            Sign in
          </button>
        </form>

        <div className="auth-footer">
          Registering a new company? <Link to="/signup" className="font-semibold">Create workspace</Link>
        </div>

        <details className="login-demo">
          <summary>Try a seeded demo account <span>Local setup only</span></summary>
          <div className="login-demo-content">
            <p>Available after <code>npm run seed</code>. Password: <code className="mono">Password123</code></p>
            <div className="demo-chips">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  className="demo-chip"
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword('Password123');
                  }}
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        </details>
      </div>
    </AuthShell>
  );
}
