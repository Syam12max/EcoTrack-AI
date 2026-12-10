import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import CrudResourcePage from '../components/CrudResourcePage';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import api from '../services/api';

export default function IncidentsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  const [selectedIncident, setSelectedIncident] = useState(null);
  const [aiLang, setAiLang] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [aiError, setAiError] = useState('');

  const openIncidentDetails = (inc) => {
    setSelectedIncident(inc);
    setAiAnalysis('');
    setAiError('');
    setAiModel('');
  };

  const runIncidentAi = async () => {
    if (!selectedIncident) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await api.post(`/ai/analyze/incident/${selectedIncident._id}`, { language: aiLang });
      setAiAnalysis(res.data.analysis);
      setAiModel(res.data.model || '');
    } catch (err) {
      setAiError(err.response?.data?.message || 'Unable to run AI incident analysis.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <>
      <CrudResourcePage
        title="Forest Incident Management"
        subtitle="Investigate poaching, illegal logging, encroachment, and citizen-reported threats."
        icon="bi-exclamation-triangle"
        endpoint="/incidents"
        canWrite={canWrite}
        canDelete={canDelete}
        searchPlaceholder="Search by tracking code, title, or location..."
        extraRowActions={(item) => (
          <button
            type="button"
            className="btn btn-sm eco-btn-navy me-1"
            onClick={() => openIncidentDetails(item)}
            title="Inspect & Analyze with AI"
          >
            <i className="bi bi-stars me-1" />
            <span className="d-none d-xl-inline">Analyze with AI</span>
          </button>
        )}
        defaultForm={{
          title: '',
          category: 'Illegal Logging',
          severity: 'Medium',
          status: 'Reported',
          source: 'Officer',
          forest: '',
          assignedOfficer: '',
          locationText: '',
          description: '',
          resolutionNotes: ''
        }}
        filters={[
          { key: 'status', label: 'Statuses', options: ['Reported', 'Investigating', 'In Progress', 'Resolved', 'Closed'] },
          { key: 'severity', label: 'Severities', options: ['Low', 'Medium', 'High', 'Critical'] },
          { key: 'source', label: 'Sources', options: ['Officer', 'Citizen', 'Patrol', 'Sensor'] }
        ]}
        columns={[
          { key: 'trackingCode', label: 'Code', render: (r) => <span className="fw-semibold">{r.trackingCode}</span> },
          {
            key: 'title',
            label: 'Incident',
            render: (r) => (
              <div>
                <div className="fw-semibold">{r.title}</div>
                <small className="text-muted">{r.locationText}</small>
              </div>
            )
          },
          { key: 'category', label: 'Category' },
          { key: 'source', label: 'Source' },
          { key: 'assignedOfficer', label: 'Officer', render: (r) => r.assignedOfficer?.fullName || 'Unassigned' },
          { key: 'severity', label: 'Severity', badge: true },
          { key: 'status', label: 'Status', badge: true }
        ]}
        fields={[
          { name: 'title', label: 'Incident Title', required: true, fullWidth: true },
          {
            name: 'category',
            label: 'Category',
            type: 'select',
            options: ['Illegal Logging', 'Poaching', 'Encroachment', 'Pollution', 'Wildlife Injury', 'Illegal Mining', 'Fence Breach', 'Other']
          },
          { name: 'severity', label: 'Severity', type: 'select', options: ['Low', 'Medium', 'High', 'Critical'] },
          { name: 'status', label: 'Status', type: 'select', options: ['Reported', 'Investigating', 'In Progress', 'Resolved', 'Closed'] },
          { name: 'source', label: 'Source', type: 'select', options: ['Officer', 'Citizen', 'Patrol', 'Sensor'] },
          { name: 'forest', label: 'Forest Reserve', type: 'select', lookupEndpoint: '/forests' },
          { name: 'assignedOfficer', label: 'Assigned Officer', type: 'select', lookupEndpoint: '/officers', lookupLabel: 'fullName' },
          { name: 'locationText', label: 'Location', required: true, fullWidth: true },
          { name: 'description', label: 'Description', type: 'textarea', required: true, fullWidth: true },
          { name: 'resolutionNotes', label: 'Resolution Notes', type: 'textarea', fullWidth: true }
        ]}
      />

      {selectedIncident && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} tabIndex="-1">
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="badge text-bg-dark me-2">{selectedIncident.trackingCode}</span>
                  <span className="fw-bold">{selectedIncident.title}</span>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedIncident(null)} />
              </div>
              <div className="modal-body">
                <div className="row g-2 mb-3 small">
                  <div className="col-6 col-md-3">
                    <div className="text-muted">Category</div>
                    <div className="fw-semibold">{selectedIncident.category}</div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-muted">Severity</div>
                    <StatusBadge value={selectedIncident.severity} />
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-muted">Status</div>
                    <StatusBadge value={selectedIncident.status} />
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="text-muted">Forest / Officer</div>
                    <div className="fw-semibold">
                      {selectedIncident.forest?.name || '—'} / {selectedIncident.assignedOfficer?.fullName || 'Unassigned'}
                    </div>
                  </div>
                  <div className="col-12 mt-2">
                    <div className="text-muted">Location &amp; Description</div>
                    <div className="p-2 rounded border mt-1" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                      <div className="fw-semibold">{selectedIncident.locationText}</div>
                      <div>{selectedIncident.description}</div>
                    </div>
                  </div>
                </div>

                <div className="alert alert-info py-2 small mb-3">
                  <i className="bi bi-shield-check me-1" />
                  <strong>Human Review Required:</strong> AI Incident Analysis is strictly read-only and never modifies incident severity, status, or MongoDB records automatically.
                </div>

                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <h6 className="fw-bold mb-0">AI Incident Analysis</h6>
                  <div className="d-flex gap-2">
                    <select
                      className="form-select form-select-sm"
                      style={{ width: 140 }}
                      value={aiLang}
                      onChange={(e) => setAiLang(e.target.value)}
                    >
                      <option value="en">English</option>
                      <option value="te">తెలుగు (Telugu)</option>
                    </select>
                    <button type="button" className="btn btn-sm eco-btn-navy" onClick={runIncidentAi} disabled={aiLoading}>
                      {aiLoading ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" /> Analyzing...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-stars me-1" /> Analyze with AI
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {aiError && <div className="alert alert-warning py-2 small">{aiError}</div>}

                {aiLoading && !aiAnalysis && (
                  <div>
                    <div className="eco-skeleton mb-2" style={{ width: '80%' }} />
                    <div className="eco-skeleton mb-2" style={{ width: '95%' }} />
                    <div className="eco-skeleton" style={{ width: '65%' }} />
                  </div>
                )}

                {aiAnalysis && (
                  <div className="p-3 rounded border" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="badge text-bg-success">Advisory Analysis</span>
                      {aiModel && <small className="text-muted">Model: {aiModel}</small>}
                    </div>
                    <div className="eco-markdown small">
                      <ReactMarkdown>{aiAnalysis}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedIncident(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
