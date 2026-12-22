import { useEffect, useState } from 'react';
import { ShieldCheck, Building2 } from 'lucide-react';
import { api } from '../api';
import { formatDate, formatDateTime } from '../utils/format';
import { Alert, Spinner } from '../components/UI';

export function CompanyPage() {
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/companies/current')
      .then((data) => setCompany(data.company))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '48px 0', display: 'flex', justifyContent: 'center' }}>
        <Spinner label="Loading company profile..." />
      </div>
    );
  }

  if (error || !company) {
    return <Alert type="error">{error || 'Could not load company profile.'}</Alert>;
  }

  const isDemoFixture = String(company.verificationSource || '').toLowerCase().includes('demo seed');

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Taxpayer Identity</div>
          <h1>Company &amp; GST Verification</h1>
          <p>Read-only taxpayer identity recorded when this workspace was registered.</p>
        </div>
        <span className={`badge ${isDemoFixture ? 'badge-in_review' : 'badge-active'}`} style={{ padding: '6px 12px', fontSize: 12 }}>
          <ShieldCheck size={14} />
          {isDemoFixture ? 'Demo Fixture Workspace' : 'Verified via GST Portal'}
        </span>
      </div>

      {isDemoFixture && (
        <Alert type="warning">
          This workspace uses local demo seed data for testing roles and hierarchy. To verify a real business via live GST portal CAPTCHA lookup, sign up with a new account.
        </Alert>
      )}

      <div className="card">
        <div className="card-header">
          <div className="flex items-center gap-3">
            <span className="kpi-icon kpi-icon-4" style={{ width: 44, height: 44 }}>
              <Building2 size={21} strokeWidth={2.2} />
            </span>
            <div>
              <div className="card-title" style={{ fontSize: 18 }}>{company.tradeName || company.legalName}</div>
              <div className="card-subtitle mono">{company.gstin}</div>
            </div>
          </div>
          <span className={`badge ${String(company.gstStatus).toLowerCase().includes('active') ? 'badge-active' : 'badge-low'}`}>
            {company.gstStatus || 'Unknown status'}
          </span>
        </div>

        <div className="card-body">
          <div className="review-grid">
            <div className="review-item">
              <div className="review-label">GSTIN</div>
              <div className="review-val mono">{company.gstin}</div>
            </div>
            <div className="review-item">
              <div className="review-label">GST Registration Status</div>
              <div className="review-val">{company.gstStatus || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Legal Business Name</div>
              <div className="review-val">{company.legalName || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Trade Name</div>
              <div className="review-val">{company.tradeName || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Constitution of Business</div>
              <div className="review-val">{company.constitution || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Registration Date</div>
              <div className="review-val mono">{formatDate(company.registrationDate)}</div>
            </div>
            <div className="review-item full">
              <div className="review-label">Principal Place of Business</div>
              <div className="review-val">{company.address || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Taxpayer Type</div>
              <div className="review-val">{company.taxpayerType || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Nature of Business</div>
              <div className="review-val">
                {company.natureOfBusiness?.length ? company.natureOfBusiness.join(', ') : '—'}
              </div>
            </div>
            <div className="review-item">
              <div className="review-label">State Jurisdiction</div>
              <div className="review-val">{company.stateJurisdiction || '—'}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Central Jurisdiction</div>
              <div className="review-val">{company.centralJurisdiction || '—'}</div>
            </div>
            <div className="review-item full">
              <div className="review-label">Verification Source</div>
              <div className="review-val" style={{ fontWeight: 500 }}>{company.verificationSource}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Verified Timestamp</div>
              <div className="review-val mono text-sm">{formatDateTime(company.verifiedAt)}</div>
            </div>
            <div className="review-item">
              <div className="review-label">Workspace Created</div>
              <div className="review-val mono text-sm">{formatDateTime(company.createdAt)}</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
