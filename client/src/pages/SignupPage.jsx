import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { Alert, Spinner } from '../components/UI';

export function SignupPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters with both letters and numbers.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api('/api/auth/signup', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), password },
      });
      setUser(data.user);
      navigate('/register-company', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-card">
        <h2>Register a company workspace</h2>
        <p className="auth-card-subtitle">
          Step 1 of 2: Create your Company Admin account. Next, verify your GSTIN using the official GST portal CAPTCHA.
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <Alert type="error">{error}</Alert>}

          <div className="field">
            <label className="field-label" htmlFor="signup-name">Full name</label>
            <div className="input-with-icon">
              <User size={16} className="icon-left" />
              <input
                id="signup-name"
                type="text"
                className="input"
                placeholder="e.g., Ananya Mehta"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="signup-email">Work email</label>
            <div className="input-with-icon">
              <Mail size={16} className="icon-left" />
              <input
                id="signup-email"
                type="email"
                className="input"
                placeholder="admin@yourcompany.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="signup-password">Password</label>
            <div className="input-with-icon">
              <Lock size={16} className="icon-left" />
              <input
                id="signup-password"
                type="password"
                className="input"
                placeholder="At least 8 characters (letters + numbers)"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
            {submitting ? <Spinner size="sm" /> : null}
            Continue to GST verification
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login" className="font-semibold">Sign in</Link>
        </div>
        <p className="text-xs text-muted mt-3" style={{ textAlign: 'center' }}>
          Employees should join an existing company using the invitation link sent by their Company Admin.
        </p>
      </div>
    </AuthShell>
  );
}
