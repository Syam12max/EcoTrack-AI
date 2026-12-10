import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function DomainAiPanel({ domain, title, subtitle }) {
  const { hasRole } = useAuth();
  const [language, setLanguage] = useState('en');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');

  if (!hasRole('admin', 'officer', 'ranger')) return null;

  const runAnalysis = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/ai/analyze/domain', { domain, language });
      setAnalysis(res.data.analysis);
      setMeta({ model: res.data.model, domain: res.data.domain });
    } catch (err) {
      setError(err.response?.data?.message || 'AI analysis could not be completed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="eco-card p-3 mb-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <div className="fw-bold d-flex align-items-center gap-2">
            <i className="bi bi-cpu text-success" />
            <span>{title}</span>
          </div>
          <div className="text-muted small">{subtitle}</div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <select
            className="form-select form-select-sm"
            style={{ width: 135 }}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
          </select>
          <button type="button" className="btn btn-sm eco-btn-navy" onClick={runAnalysis} disabled={loading}>
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-1" /> Analyzing...
              </>
            ) : (
              <>
                <i className="bi bi-stars me-1" /> Analyze with AI
              </>
            )}
          </button>
          {analysis && (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAnalysis('')}>
              Hide
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-warning py-2 small mt-3 mb-0">{error}</div>}

      {loading && !analysis && (
        <div className="mt-3">
          <div className="eco-skeleton mb-2" style={{ width: '75%' }} />
          <div className="eco-skeleton mb-2" style={{ width: '92%' }} />
          <div className="eco-skeleton" style={{ width: '60%' }} />
        </div>
      )}

      {analysis && (
        <div className="mt-3 p-3 rounded border" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="badge text-bg-success">Grounded in Live MongoDB Records</span>
            {meta?.model && <small className="text-muted">Model: {meta.model} · Advisory Only</small>}
          </div>
          <div className="eco-markdown small">
            <ReactMarkdown>{analysis}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
