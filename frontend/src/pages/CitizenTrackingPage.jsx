import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';

export default function CitizenTrackingPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [trackingCode, setTrackingCode] = useState(searchParams.get('code') || '');
  const [trackedReport, setTrackedReport] = useState(null);
  const [myReports, setMyReports] = useState([]);
  const [lookupError, setLookupError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLookup = async (codeToSearch) => {
    const clean = (codeToSearch || '').trim();
    if (!clean) return;
    setLoading(true);
    setLookupError('');
    setTrackedReport(null);
    try {
      const res = await api.get(`/incidents/track/${encodeURIComponent(clean)}`);
      setTrackedReport(res.data.data);
    } catch (err) {
      setLookupError(err.response?.data?.message || 'Report not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('code');
    if (initial) performLookup(initial);
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      api
        .get('/incidents/my-reports')
        .then((res) => setMyReports(res.data.data || []))
        .catch(() => {});
    }
  }, [user]);

  return (
    <div className="container-fluid px-0" style={{ maxWidth: 940 }}>
      <PageHeader
        icon="bi-search"
        title="Citizen Report Tracking"
        subtitle="Enter a tracking code (e.g. ECO-2026-1002) to check real-time response status."
      />

      <div className="eco-card p-3 mb-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            performLookup(trackingCode);
          }}
          className="row g-2"
        >
          <div className="col-12 col-sm-9">
            <input
              type="text"
              className="form-control"
              placeholder="Enter Tracking Code (e.g., ECO-2026-1002)"
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
            />
          </div>
          <div className="col-12 col-sm-3">
            <button type="submit" className="btn eco-btn-primary w-100" disabled={loading}>
              {loading ? 'Searching...' : 'Track Report'}
            </button>
          </div>
        </form>

        {lookupError && <div className="alert alert-warning mt-3 mb-0">{lookupError}</div>}

        {trackedReport && (
          <div className="mt-3 p-3 rounded border" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
              <div>
                <span className="badge text-bg-dark mb-1">{trackedReport.trackingCode}</span>
                <h5 className="fw-bold mb-1">{trackedReport.title}</h5>
                <div className="small text-muted">
                  {trackedReport.category} · {trackedReport.locationText}
                  {trackedReport.forest ? ` · ${trackedReport.forest.name}` : ''}
                </div>
              </div>
              <div className="d-flex gap-2">
                <StatusBadge value={trackedReport.severity} />
                <StatusBadge value={trackedReport.status} />
              </div>
            </div>
            <p className="mt-3 mb-2">{trackedReport.description}</p>
            <div className="small text-muted">
              Assigned Officer: <strong>{trackedReport.assignedOfficer?.fullName || 'Pending Assignment'}</strong>
              {trackedReport.resolutionNotes && (
                <div className="mt-1 text-success">Resolution Notes: {trackedReport.resolutionNotes}</div>
              )}
            </div>
          </div>
        )}
      </div>

      {user && (
        <div className="eco-card p-3">
          <h6 className="fw-bold mb-3">My Submitted Reports ({myReports.length})</h6>
          {myReports.length === 0 ? (
            <p className="text-muted small mb-0">You have not submitted any reports yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table eco-table table-sm">
                <thead>
                  <tr>
                    <th>Tracking Code</th>
                    <th>Title</th>
                    <th>Location</th>
                    <th>Severity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myReports.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 fw-semibold"
                          onClick={() => {
                            setTrackingCode(r.trackingCode);
                            performLookup(r.trackingCode);
                          }}
                        >
                          {r.trackingCode}
                        </button>
                      </td>
                      <td>{r.title}</td>
                      <td>{r.locationText}</td>
                      <td><StatusBadge value={r.severity} /></td>
                      <td><StatusBadge value={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
