import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';

export default function CitizenReportPage() {
  const { user } = useAuth();
  const [forests, setForests] = useState([]);
  const [form, setForm] = useState({
    title: '',
    category: 'Illegal Logging',
    severity: 'Medium',
    forest: '',
    locationText: '',
    description: '',
    reporterName: user?.name || '',
    reporterContact: user?.email || ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    api
      .get('/forests')
      .then((res) => setForests(res.data.data || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim() || !form.locationText.trim() || !form.description.trim()) {
      setError('Please fill in Title, Location, and Description.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/incidents/citizen', form);
      setSubmitted(res.data);
      setForm({
        title: '',
        category: 'Illegal Logging',
        severity: 'Medium',
        forest: '',
        locationText: '',
        description: '',
        reporterName: user?.name || '',
        reporterContact: user?.email || ''
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-fluid px-0" style={{ maxWidth: 860 }}>
      <PageHeader
        icon="bi-megaphone"
        title="Citizen Incident Reporting"
        subtitle="Report illegal logging, poaching, injured wildlife, or forest hazards directly to range officers."
      />

      {submitted && (
        <div className="alert alert-success">
          <h6 className="fw-bold mb-1">Report Submitted Successfully!</h6>
          <p className="mb-2 small">
            Save your tracking code to monitor officer response:{' '}
            <span className="badge text-bg-dark fs-6">{submitted.trackingCode}</span>
          </p>
          <Link to={user ? `/track-report?code=${submitted.trackingCode}` : `/public-track?code=${submitted.trackingCode}`} className="btn btn-sm eco-btn-primary">
            Track This Report
          </Link>
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="eco-card p-4">
        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-12">
              <label className="form-label fw-semibold small">Incident Title *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., Smoke spotted near eastern trail"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>

            <div className="col-12 col-md-4">
              <label className="form-label fw-semibold small">Category</label>
              <select
                className="form-select"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {['Illegal Logging', 'Poaching', 'Encroachment', 'Pollution', 'Wildlife Injury', 'Illegal Mining', 'Fence Breach', 'Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="col-12 col-md-4">
              <label className="form-label fw-semibold small">Urgency / Severity</label>
              <select
                className="form-select"
                value={form.severity}
                onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
              >
                {['Low', 'Medium', 'High', 'Critical'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-12 col-md-4">
              <label className="form-label fw-semibold small">Forest Reserve (Optional)</label>
              <select
                className="form-select"
                value={form.forest}
                onChange={(e) => setForm((p) => ({ ...p, forest: e.target.value }))}
              >
                <option value="">Not sure / Unlisted</option>
                {forests.map((f) => (
                  <option key={f._id} value={f._id}>{f.name}</option>
                ))}
              </select>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Exact Location / Landmark *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Road mile marker, village boundary, stream name..."
                value={form.locationText}
                onChange={(e) => setForm((p) => ({ ...p, locationText: e.target.value }))}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Observation Details *</label>
              <textarea
                rows={4}
                className="form-control"
                placeholder="Describe what you observed, approximate time, vehicles/people if safe to note..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                required
              />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label fw-semibold small">Your Name (Optional)</label>
              <input
                type="text"
                className="form-control"
                value={form.reporterName}
                onChange={(e) => setForm((p) => ({ ...p, reporterName: e.target.value }))}
              />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label fw-semibold small">Contact Email / Phone (Optional)</label>
              <input
                type="text"
                className="form-control"
                value={form.reporterContact}
                onChange={(e) => setForm((p) => ({ ...p, reporterContact: e.target.value }))}
              />
            </div>
          </div>

          <div className="mt-4 d-flex gap-2">
            <button type="submit" className="btn eco-btn-primary px-4" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Incident Report'}
            </button>
            {!user && (
              <Link to="/login" className="btn btn-outline-secondary">
                Back to Sign In
              </Link>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
