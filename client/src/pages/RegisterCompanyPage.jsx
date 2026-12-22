import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckSquare, ShieldCheck, RefreshCw, LogOut, ArrowRight, RotateCcw, CheckCircle2, Clock } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { checkGstinClient, formatDate, formatDateTime } from '../utils/format';
import { Alert, Spinner, ThemeToggle } from '../components/UI';

export function RegisterCompanyPage() {
  const { user, logout, refresh } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [gstin, setGstin] = useState('');
  const [captchaSession, setCaptchaSession] = useState(null);
  const [captchaValue, setCaptchaValue] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [lookup, setLookup] = useState(null);
  const [error, setError] = useState('');

  const gstinCheck = checkGstinClient(gstin);

  const loadCaptcha = useCallback(async () => {
    setError('');
    setLoadingCaptcha(true);
    setCaptchaValue('');
    try {
      const data = await api('/api/gst/captcha', { method: 'POST', body: {} });
      setCaptchaSession(data);
      setSecondsLeft(data.expiresInSeconds || 600);
    } catch (err) {
      setCaptchaSession(null);
      setSecondsLeft(0);
      setError(err.message);
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    if (!captchaSession || lookup) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [captchaSession, lookup]);

  const handleLookup = async (event) => {
    event.preventDefault();
    setError('');
    if (!gstinCheck.valid) {
      setError(gstinCheck.reason);
      return;
    }
    if (!captchaSession?.sessionId || secondsLeft <= 0) {
      setError('Load a fresh CAPTCHA image from the GST portal first.');
      return;
    }
    if (!captchaValue.trim()) {
      setError('Type the characters shown in the CAPTCHA image.');
      return;
    }
    setLookingUp(true);
    try {
      const data = await api('/api/gst/lookup', {
        method: 'POST',
        body: {
          sessionId: captchaSession.sessionId,
          gstin: gstinCheck.value,
          captcha: captchaValue.trim(),
        },
      });
      setLookup(data.lookup);
      setCaptchaSession(null);
      setCaptchaValue('');
    } catch (err) {
      setError(err.message);
      // Single-use session was consumed on the backend; clear so user fetches a fresh CAPTCHA
      setCaptchaSession(null);
      setCaptchaValue('');
      setSecondsLeft(0);
    } finally {
      setLookingUp(false);
    }
  };

  const handleCancelLookup = async () => {
    setError('');
    if (lookup?.id) {
      try {
        await api(`/api/gst/lookups/${lookup.id}`, { method: 'DELETE' });
      } catch {
        // Ignore if already expired
      }
    }
    setLookup(null);
    loadCaptcha();
  };

  const handleConfirmCompany = async () => {
    if (!lookup?.id) return;
    setError('');
    setConfirming(true);
    try {
      await api('/api/companies', { method: 'POST', body: { lookupId: lookup.id } });
      await refresh();
      toast('Company workspace created and GSTIN verified.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const stepIndex = lookup ? 3 : captchaSession ? 2 : 1;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const captchaMax = captchaSession?.expiresInSeconds || 600;
  const captchaPct = captchaSession ? Math.max(0, Math.min(100, Math.round((secondsLeft / captchaMax) * 100))) : 0;

  return (
    <div className="onboarding-shell">
      <header className="onboarding-header">
        <div className="brand-mark" style={{ fontSize: 16 }}>
          <div className="brand-mark-box" style={{ width: 30, height: 30 }}>
            <CheckSquare size={16} strokeWidth={2.5} />
          </div>
          <span>taskflow</span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <ThemeToggle compact />
          <span className="text-sm text-muted mono">{user?.email}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <main className="onboarding-main">
        <div className="onboarding-container">
          <div>
            <div className="page-eyebrow">Step 2 of 2 · Verification</div>
            <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em' }}>Verify your business with GSTIN</h1>
            <p className="text-muted mt-2" style={{ fontSize: 14, maxWidth: 640 }}>
              Official taxpayer details are retrieved directly from the GST portal public search after you complete the human CAPTCHA. CAPTCHA values are never stored or solved automatically.
            </p>
          </div>

          <div className="stepper" aria-label="Registration steps">
            <div className={`step ${stepIndex === 1 ? 'active' : 'done'}`}>
              <span className="step-num">{stepIndex > 1 ? '✓' : '1'}</span>
              <span>Enter GSTIN</span>
            </div>
            <div className={`step ${stepIndex === 2 ? 'active' : stepIndex > 2 ? 'done' : ''}`}>
              <span className="step-num">{stepIndex > 2 ? '✓' : '2'}</span>
              <span>Manual CAPTCHA</span>
            </div>
            <div className={`step ${stepIndex === 3 ? 'active' : ''}`}>
              <span className="step-num">3</span>
              <span>Review & confirm</span>
            </div>
          </div>

          {error && <Alert type="error">{error}</Alert>}

          {!lookup ? (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">GST taxpayer lookup</div>
                  <div className="card-subtitle">Source: services.gst.gov.in/services/searchtp</div>
                </div>
                <ShieldCheck size={20} style={{ color: 'var(--primary)' }} />
              </div>

              <div className="card-body">
                <form onSubmit={handleLookup} className="auth-form">
                  <div className="field">
                    <div className="flex items-center justify-between">
                      <label className="field-label" htmlFor="gstin-input">15-character GSTIN *</label>
                      <span className="mono text-xs text-muted">{gstin.length}/15</span>
                    </div>
                    <input
                      id="gstin-input"
                      type="text"
                      className={`input mono ${gstin && !gstinCheck.valid ? 'error' : ''}`}
                      placeholder="e.g., 27AAACP1234A1Z5"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
                      maxLength={15}
                      required
                    />
                    {gstin && (
                      <span className={gstinCheck.valid ? 'field-hint' : 'field-error'} style={gstinCheck.valid ? { color: 'var(--success)', fontWeight: 700 } : undefined}>
                        {gstinCheck.valid ? 'Valid GSTIN format and checksum.' : gstinCheck.reason}
                      </span>
                    )}
                  </div>

                  <div className="field">
                    <label className="field-label">Official GST Portal CAPTCHA</label>
                    <div className="captcha-box">
                      {loadingCaptcha ? (
                        <div style={{ minWidth: 160, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Spinner size="sm" label="Loading CAPTCHA..." />
                        </div>
                      ) : captchaSession?.imageDataUrl ? (
                        <img
                          src={captchaSession.imageDataUrl}
                          alt="Official GST portal CAPTCHA verification image"
                          className="captcha-img"
                        />
                      ) : (
                        <div className="text-sm text-muted" style={{ minWidth: 160 }}>
                          Click &ldquo;Load CAPTCHA&rdquo; to fetch a live image from the GST portal.
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={loadCaptcha}
                        disabled={loadingCaptcha || lookingUp}
                      >
                        <RefreshCw size={14} />
                        {captchaSession ? 'Refresh image' : 'Load CAPTCHA'}
                      </button>

                      {captchaSession && (
                        <>
                          <span className="mono text-xs text-muted flex items-center gap-2" style={{ marginLeft: 'auto' }}>
                            <Clock size={13} />
                            {secondsLeft > 0 ? `${mm}:${ss}` : 'Expired'}
                          </span>
                          <div className="captcha-timer-bar" aria-hidden="true">
                            <div className="captcha-timer-fill" style={{ width: `${captchaPct}%` }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="captcha-input">Enter the characters shown above *</label>
                    <input
                      id="captcha-input"
                      type="text"
                      className="input mono"
                      placeholder="Type CAPTCHA manually"
                      value={captchaValue}
                      onChange={(e) => setCaptchaValue(e.target.value)}
                      autoComplete="off"
                      disabled={!captchaSession || secondsLeft <= 0 || lookingUp}
                      maxLength={12}
                    />
                    <span className="field-hint">
                      Each CAPTCHA session is single-use. If it fails or expires, refresh to fetch a new image.
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={lookingUp || loadingCaptcha || !gstinCheck.valid || !captchaSession || secondsLeft <= 0}
                  >
                    {lookingUp ? <Spinner size="sm" /> : <ArrowRight size={16} />}
                    {lookingUp ? 'Retrieving taxpayer record...' : 'Fetch taxpayer details'}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title flex items-center gap-2">
                    <CheckCircle2 size={18} style={{ color: 'var(--success)' }} />
                    <span>Review retrieved taxpayer details</span>
                  </div>
                  <div className="card-subtitle">Read-only information retrieved live from the GST portal. Verify carefully before confirming.</div>
                </div>
                <span className={`badge ${String(lookup.gstStatus).toLowerCase().includes('active') ? 'badge-active' : 'badge-low'}`}>
                  {lookup.gstStatus || 'Retrieved'}
                </span>
              </div>

              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div className="review-grid">
                  <div className="review-item">
                    <div className="review-label">GSTIN</div>
                    <div className="review-val mono">{lookup.gstin}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Registration Status</div>
                    <div className="review-val">{lookup.gstStatus || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Legal Business Name</div>
                    <div className="review-val">{lookup.legalName || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Trade Name</div>
                    <div className="review-val">{lookup.tradeName || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Constitution of Business</div>
                    <div className="review-val">{lookup.constitution || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Registration Date</div>
                    <div className="review-val">{formatDate(lookup.registrationDate)}</div>
                  </div>
                  <div className="review-item full">
                    <div className="review-label">Principal Place of Business</div>
                    <div className="review-val">{lookup.address || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Taxpayer Type</div>
                    <div className="review-val">{lookup.taxpayerType || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Nature of Business</div>
                    <div className="review-val">
                      {lookup.natureOfBusiness?.length ? lookup.natureOfBusiness.join(', ') : '—'}
                    </div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">State Jurisdiction</div>
                    <div className="review-val">{lookup.stateJurisdiction || '—'}</div>
                  </div>
                  <div className="review-item">
                    <div className="review-label">Central Jurisdiction</div>
                    <div className="review-val">{lookup.centralJurisdiction || '—'}</div>
                  </div>
                  <div className="review-item full">
                    <div className="review-label">Verification Source & Timestamp</div>
                    <div className="review-val" style={{ fontWeight: 500, fontSize: 12.5 }}>
                      {lookup.verificationSource} · Retrieved {formatDateTime(lookup.retrievedAt)}
                    </div>
                  </div>
                </div>

                <Alert type="info">
                  Confirming creates an isolated company workspace linked to this verified GSTIN and assigns you as the <strong>Company Admin</strong>.
                </Alert>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancelLookup}
                    disabled={confirming}
                  >
                    <RotateCcw size={15} />
                    Cancel & look up again
                  </button>
                  <button
                    type="button"
                    className="btn btn-success btn-lg"
                    onClick={handleConfirmCompany}
                    disabled={confirming}
                  >
                    {confirming ? <Spinner size="sm" /> : <CheckCircle2 size={16} />}
                    Confirm & create company
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
