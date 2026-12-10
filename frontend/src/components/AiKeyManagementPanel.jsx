import React, { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash'
];

export default function AiKeyManagementPanel({ onUpdated }) {
  const { hasRole } = useAuth();
  const isSuperAdmin = hasRole('admin', 'superadmin');

  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelInput, setModelInput] = useState('gemini-3.5-flash-lite');
  const [showKey, setShowKey] = useState(false);

  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadConfig = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/ai/config/status');
      const data = res.data.data;
      setConfig(data);
      if (data?.model) setModelInput(data.model);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.response?.data?.message || 'Failed to load AI configuration status.' });
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  if (!isSuperAdmin) {
    return (
      <div className="eco-card p-4">
        <div className="d-flex align-items-center gap-3">
          <div className="eco-stat-icon bg-danger bg-opacity-10 text-danger">
            <i className="bi bi-shield-lock" />
          </div>
          <div>
            <h6 className="fw-bold mb-1">Super Admin Access Required</h6>
            <p className="text-muted small mb-0">
              AI API Key Management is restricted to Super Admin accounts. Regular officers, rangers, and citizens cannot view or modify AI credentials.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const scrubInputKey = (msg) => {
    let text = String(msg || 'Request failed');
    if (apiKeyInput.trim().length >= 6) {
      text = text.split(apiKeyInput.trim()).join('[REDACTED]');
    }
    return text;
  };

  const handleTestKey = async () => {
    setFeedback({ type: '', text: '' });
    const trimmed = apiKeyInput.trim();

    if (trimmed && trimmed.length < 15) {
      setFeedback({ type: 'warning', text: 'Please enter a valid Gemini API key (minimum 15 characters).' });
      return;
    }
    if (!trimmed && !config?.configured) {
      setFeedback({ type: 'warning', text: 'Enter a Gemini API key to test.' });
      return;
    }

    setTesting(true);
    try {
      const payload = trimmed
        ? { apiKey: trimmed, model: modelInput }
        : { useSavedKey: true, model: modelInput };
      const res = await api.post('/ai/config/test', payload);
      setFeedback({ type: 'success', text: res.data.message || 'Gemini API key connected successfully.' });
      loadConfig();
    } catch (err) {
      setFeedback({ type: 'danger', text: scrubInputKey(err.response?.data?.message || 'API key test failed.') });
      if (!trimmed) loadConfig();
    } finally {
      setTesting(false);
    }
  };

  const handleSaveClick = (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    const trimmed = apiKeyInput.trim();
    if (!trimmed || trimmed.length < 15 || /\s/.test(trimmed)) {
      setFeedback({
        type: 'warning',
        text: 'Enter a valid Gemini API key (15–300 characters, no spaces) before saving.'
      });
      return;
    }
    if (config?.hasSavedKey) {
      setShowConfirmModal(true);
    } else {
      executeSaveKey();
    }
  };

  const executeSaveKey = async () => {
    setShowConfirmModal(false);
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put('/ai/config/key', {
        apiKey: apiKeyInput.trim(),
        model: modelInput
      });
      setConfig(res.data.data);
      setApiKeyInput('');
      setShowKey(false);
      setFeedback({ type: 'success', text: res.data.message });
      if (onUpdated) onUpdated();
    } catch (err) {
      setFeedback({
        type: 'danger',
        text: scrubInputKey(err.response?.data?.message || 'Failed to save Gemini API key.')
      });
    } finally {
      setSaving(false);
    }
  };

  const statusBadgeClass =
    config?.connectionStatus === 'Connected'
      ? 'text-bg-success'
      : config?.connectionStatus === 'Invalid'
        ? 'text-bg-danger'
        : 'text-bg-warning';

  return (
    <div className="eco-card p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 pb-3 border-bottom">
        <div>
          <h6 className="fw-bold mb-1">
            <i className="bi bi-key me-2 text-primary" />
            AI Configuration → API Key Management
          </h6>
          <p className="text-muted small mb-0">
            Securely update the Google Gemini API key from the UI. Keys are validated first, encrypted with AES-256-GCM, and applied immediately without restarting the server.
          </p>
        </div>
        {config && (
          <span className={`badge ${statusBadgeClass} px-3 py-2`}>
            {config.connectionStatus || 'Not Configured'}
          </span>
        )}
      </div>

      {loading ? (
        <div className="py-3">
          <div className="eco-skeleton mb-2" style={{ width: '45%' }} />
          <div className="eco-skeleton mb-2" style={{ width: '75%' }} />
          <div className="eco-skeleton" style={{ width: '55%' }} />
        </div>
      ) : (
        <>
          {config && !config.encryptionReady && (
            <div className="alert alert-danger py-2 small">
              <strong>Encryption Secret Missing:</strong> Set <code>GEMINI_KEY_ENCRYPTION_SECRET</code> (16+ characters) in backend environment variables before saving keys to MongoDB.
            </div>
          )}

          {/* Safe Metadata Summary */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-4">
              <div className="p-3 rounded border h-100" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                <div className="text-muted small fw-semibold text-uppercase">AI Provider &amp; Source</div>
                <div className="fw-bold mt-1">{config?.provider || 'Google Gemini'}</div>
                <div className="small text-muted mt-1">
                  Active Source:{' '}
                  <span className="fw-semibold">
                    {config?.source === 'database'
                      ? 'MongoDB (AES-256-GCM)'
                      : config?.source === 'env'
                        ? 'Environment Fallback'
                        : 'None'}
                  </span>
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 rounded border h-100" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                <div className="text-muted small fw-semibold text-uppercase">Masked Saved Key</div>
                <div className="fw-bold font-monospace mt-1">{config?.maskedKey || 'Not Configured'}</div>
                <div className="small text-muted mt-1">Model: {config?.model || 'gemini-3.5-flash-lite'}</div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3 rounded border h-100" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                <div className="text-muted small fw-semibold text-uppercase">Last Updated</div>
                <div className="fw-bold mt-1">
                  {config?.lastUpdatedAt ? new Date(config.lastUpdatedAt).toLocaleString() : 'Never saved in DB'}
                </div>
                <div className="small text-muted mt-1">
                  {config?.updatedBy?.name ? `By ${config.updatedBy.name}` : 'No UI update recorded'}
                </div>
              </div>
            </div>
          </div>

          {feedback.text && (
            <div className={`alert alert-${feedback.type} py-2 small d-flex justify-content-between align-items-center`}>
              <span>{feedback.text}</span>
              <button type="button" className="btn-close btn-sm" onClick={() => setFeedback({ type: '', text: '' })} />
            </div>
          )}

          {/* Key Entry Form */}
          <form onSubmit={handleSaveClick} autoComplete="off">
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">AI Provider</label>
                <input className="form-control" value="Google Gemini" disabled readOnly />
              </div>

              <div className="col-12 col-md-4">
                <label className="form-label small fw-semibold">Gemini Model</label>
                <select
                  className="form-select"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-md-4 d-flex flex-column justify-content-end">
                <div className="small text-muted">
                  <i className="bi bi-lock-fill text-success me-1" />
                  Encrypted at rest with AES-256-GCM
                </div>
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold">Gemini API Key</label>
                <div className="input-group">
                  <input
                    type={showKey ? 'text' : 'password'}
                    className="form-control font-monospace"
                    placeholder="Paste Google AI Studio Gemini API Key..."
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    autoComplete="new-password"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowKey((s) => !s)}
                    title={showKey ? 'Hide key' : 'Show key'}
                  >
                    <i className={`bi ${showKey ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
                <div className="form-text small">
                  Never stored in browser storage. Leave blank and click &ldquo;Test API Key&rdquo; to test the currently active key.
                </div>
              </div>
            </div>

            <div className="mt-4 d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={handleTestKey}
                disabled={testing || saving}
              >
                {testing ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" /> Testing Connection...
                  </>
                ) : (
                  <>
                    <i className="bi bi-plug me-1" /> Test API Key
                  </>
                )}
              </button>

              <button
                type="submit"
                className="btn eco-btn-primary"
                disabled={saving || testing || !config?.encryptionReady}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" /> Verifying &amp; Saving...
                  </>
                ) : (
                  <>
                    <i className="bi bi-shield-check me-1" />
                    {config?.hasSavedKey ? 'Update API Key' : 'Save API Key'}
                  </>
                )}
              </button>
            </div>
          </form>
        </>
      )}

      {/* Confirmation Dialog Before Replacing Existing Key */}
      {showConfirmModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  <i className="bi bi-shield-exclamation text-warning me-2" />
                  Replace Existing Gemini API Key?
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowConfirmModal(false)} />
              </div>
              <div className="modal-body small">
                You are about to replace the currently saved key (<code>{config?.maskedKey}</code>). The new key will be tested against Google Gemini first—if verification fails, the existing working key will be preserved.
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowConfirmModal(false)}>
                  Cancel
                </button>
                <button type="button" className="btn eco-btn-primary btn-sm" onClick={executeSaveKey}>
                  Verify &amp; Replace Key
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
