import { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatRole } from '../utils/format';
import { Alert, Avatar, RoleBadge, Spinner } from '../components/UI';

export function SettingsPage() {
  const { user, manager, refresh } = useAuth();
  const { theme, setTheme, themes } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');

  const handleSaveName = async (e) => {
    e.preventDefault();
    setNameError('');
    setNameBusy(true);
    try {
      await api('/api/auth/me', { method: 'PATCH', body: { name: name.trim() } });
      await refresh();
      toast('Profile updated.', 'success');
    } catch (err) {
      setNameError(err.message);
    } finally {
      setNameBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwBusy(true);
    try {
      await api('/api/auth/me', { method: 'PATCH', body: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password changed successfully.', 'success');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Preferences</div>
          <h1>Account Settings</h1>
          <p>Switch visual theme, update your display name, or change your password.</p>
        </div>
      </div>

      {/* Appearance Theme Switcher */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title flex items-center gap-2">
              <Palette size={16} /> Appearance theme
            </div>
            <div className="card-subtitle">Choose between bold Neobrutalism and calm Swiss Minimalism. Saved on this device.</div>
          </div>
        </div>
        <div className="card-body">
          <div className="theme-cards">
            {themes.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`theme-card ${active ? 'active' : ''}`}
                  onClick={() => {
                    setTheme(item.id);
                    toast(`Switched to ${item.label} theme.`, 'info');
                  }}
                  aria-pressed={active}
                >
                  <div className={`theme-preview ${item.id === 'neobrutalism' ? 'theme-preview-neo' : 'theme-preview-min'}`} aria-hidden="true">
                    {item.id === 'neobrutalism' ? (
                      <>
                        <span style={{ width: 42, background: '#ffdc58' }} />
                        <span style={{ width: 64, background: '#ffffff' }} />
                        <span style={{ width: 28, background: '#88aaee' }} />
                        <span style={{ width: 28, background: '#a3e635' }} />
                      </>
                    ) : (
                      <>
                        <span style={{ width: 42, background: '#09090b', borderColor: '#09090b' }} />
                        <span style={{ width: 64, background: '#ffffff' }} />
                        <span style={{ width: 28, background: '#f4f4f5' }} />
                        <span style={{ width: 28, background: '#e4e4e7' }} />
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2" style={{ width: '100%' }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14.5, color: 'var(--text)' }}>
                        {item.label}
                      </div>
                      <div className="text-xs text-muted" style={{ marginTop: 2 }}>{item.description}</div>
                    </div>
                    {active && (
                      <span className="badge badge-active" style={{ flexShrink: 0 }}>
                        <Check size={12} strokeWidth={2.5} /> Active
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid-equal-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Profile</div>
          </div>
          <div className="card-body">
            <div className="person-cell" style={{ marginBottom: 20 }}>
              <Avatar name={user?.name} seed={user?.id} size="lg" />
              <div>
                <div className="font-semibold" style={{ fontSize: 16, fontFamily: 'var(--font-display)' }}>{user?.name}</div>
                <div className="text-sm text-muted">{user?.email}</div>
                <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                  <RoleBadge role={user?.role} />
                  {user?.department && <span className="badge badge-low">{user.department}</span>}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="auth-form" style={{ gap: 14 }}>
              {nameError && <Alert type="error">{nameError}</Alert>}
              <div className="field">
                <label className="field-label" htmlFor="prof-name">Display name</label>
                <input id="prof-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </div>
              <div className="field">
                <label className="field-label">Role &amp; reporting line</label>
                <input
                  className="input"
                  disabled
                  value={`${formatRole(user?.role)}${manager ? ` · Reports to ${manager.name}` : ''}`}
                />
                <span className="field-hint">Roles and reporting managers can only be modified by a Company Admin.</span>
              </div>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={nameBusy}>
                {nameBusy ? <Spinner size="sm" /> : null} Save profile
              </button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Change password</div>
          </div>
          <div className="card-body">
            <form onSubmit={handleChangePassword} className="auth-form" style={{ gap: 14 }}>
              {pwError && <Alert type="error">{pwError}</Alert>}
              <div className="field">
                <label className="field-label" htmlFor="pw-curr">Current password</label>
                <input id="pw-curr" type="password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="pw-new">New password</label>
                <input id="pw-new" type="password" className="input" placeholder="Min 8 chars, letters & numbers" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="pw-conf">Confirm new password</label>
                <input id="pw-conf" type="password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} disabled={pwBusy}>
                {pwBusy ? <Spinner size="sm" /> : null} Update password
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
