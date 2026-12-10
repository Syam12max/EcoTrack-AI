import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import PageHeader from '../components/PageHeader';
import AiKeyManagementPanel from '../components/AiKeyManagementPanel';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { hasRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageOrg = hasRole('admin', 'superadmin', 'officer');
  const isSuperAdmin = hasRole('admin', 'superadmin');

  const initialTab = searchParams.get('tab') || 'general';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t) setActiveTab(t);
  }, [searchParams]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const [alertsSound, setAlertsSound] = useState(() => localStorage.getItem('ecotrack_alert_sound') === 'true');
  const [compactTables, setCompactTables] = useState(() => localStorage.getItem('ecotrack_compact') === 'true');

  const [orgSettings, setOrgSettings] = useState({
    organizationName: '',
    divisionCode: '',
    contactEmail: '',
    emergencyHotline: '',
    minInspectionPassScore: 75,
    patrolReminderHours: 24,
    fireAlertAutoEscalate: true,
    criticalIncidentAutoNotify: true,
    defaultMapCenter: { lat: 21.5, lng: 79.0, zoom: 5 }
  });
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgMsg, setOrgMsg] = useState({ type: '', text: '' });

  const [auditLogs, setAuditLogs] = useState([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditAction, setAuditAction] = useState('all');
  const [auditResource, setAuditResource] = useState('all');
  const [healthStatus, setHealthStatus] = useState(null);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data.data) setOrgSettings(res.data.data);
      })
      .catch(() => {});
  }, []);

  const loadAuditLogs = useCallback(async () => {
    if (!canManageOrg) return;
    try {
      const params = new URLSearchParams();
      if (auditSearch.trim()) params.set('search', auditSearch.trim());
      if (auditAction !== 'all') params.set('action', auditAction);
      if (auditResource !== 'all') params.set('resource', auditResource);
      const res = await api.get(`/settings/audit-logs?${params.toString()}`);
      setAuditLogs(res.data.data || []);
    } catch {
      // restricted for non-staff roles
    }
  }, [canManageOrg, auditSearch, auditAction, auditResource]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const saveOrgSettings = async (e) => {
    e.preventDefault();
    setSavingOrg(true);
    setOrgMsg({ type: '', text: '' });
    try {
      const res = await api.put('/settings', orgSettings);
      setOrgSettings(res.data.data);
      setOrgMsg({ type: 'success', text: 'Organization settings & application preferences saved to MongoDB.' });
      loadAuditLogs();
    } catch (err) {
      setOrgMsg({ type: 'danger', text: err.response?.data?.message || 'Failed to save settings' });
    } finally {
      setSavingOrg(false);
    }
  };

  const checkHealth = async () => {
    try {
      const res = await api.get('/health');
      setHealthStatus(`Connected (${res.data.service} · ${res.data.status})`);
    } catch {
      setHealthStatus('Backend unreachable');
    }
  };

  return (
    <div className="container-fluid px-0" style={{ maxWidth: 1120 }}>
      <PageHeader
        icon="bi-gear"
        title="Settings & Governance"
        subtitle="Manage display preferences, organization configuration, AI API keys, and system audit trails."
        actions={
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={checkHealth}>
            <i className="bi bi-activity me-1" /> Test API Connection
          </button>
        }
      />

      {healthStatus && (
        <div className="alert alert-info py-2 small mb-3">{healthStatus}</div>
      )}

      {/* Enterprise Settings Navigation Tabs */}
      <ul className="nav nav-pills gap-2 mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${activeTab === 'general' ? 'eco-btn-primary active' : 'border'}`}
            onClick={() => switchTab('general')}
          >
            <i className="bi bi-sliders me-1" /> General &amp; Organization
          </button>
        </li>
        {isSuperAdmin && (
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'ai' ? 'eco-btn-primary active' : 'border'}`}
              onClick={() => switchTab('ai')}
            >
              <i className="bi bi-key me-1" /> AI Configuration
            </button>
          </li>
        )}
        {canManageOrg && (
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'audit' ? 'eco-btn-primary active' : 'border'}`}
              onClick={() => switchTab('audit')}
            >
              <i className="bi bi-journal-text me-1" /> Audit Logs ({auditLogs.length})
            </button>
          </li>
        )}
      </ul>

      {activeTab === 'general' && (
        <>
          {/* Light / Dark Theme & UI Preferences */}
          <div className="eco-card p-4 mb-3">
            <h6 className="fw-bold mb-3">Appearance &amp; Application Preferences</h6>
            <div className="mb-3">
              <label className="form-label small fw-semibold d-block">Color Theme</label>
              <div className="btn-group">
                <button
                  type="button"
                  className={`btn ${theme === 'light' ? 'eco-btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setTheme('light')}
                >
                  <i className="bi bi-sun me-1" /> Light Mode
                </button>
                <button
                  type="button"
                  className={`btn ${theme === 'dark' ? 'eco-btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setTheme('dark')}
                >
                  <i className="bi bi-moon-stars me-1" /> Dark Mode
                </button>
              </div>
            </div>

            <div className="form-check form-switch mb-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="alertSoundSwitch"
                checked={alertsSound}
                onChange={(e) => {
                  setAlertsSound(e.target.checked);
                  localStorage.setItem('ecotrack_alert_sound', String(e.target.checked));
                }}
              />
              <label className="form-check-label small" htmlFor="alertSoundSwitch">
                Enable critical fire alert audio chime
              </label>
            </div>

            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                id="compactSwitch"
                checked={compactTables}
                onChange={(e) => {
                  setCompactTables(e.target.checked);
                  localStorage.setItem('ecotrack_compact', String(e.target.checked));
                }}
              />
              <label className="form-check-label small" htmlFor="compactSwitch">
                Prefer compact table density
              </label>
            </div>
          </div>

          {/* Organization Settings (MongoDB) */}
          <div className="eco-card p-4">
            <h6 className="fw-bold mb-3">Organization Settings (MongoDB)</h6>
            {orgMsg.text && <div className={`alert alert-${orgMsg.type} py-2 small`}>{orgMsg.text}</div>}

            <form onSubmit={saveOrgSettings}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Organization Name</label>
                  <input
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.organizationName || ''}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, organizationName: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Division Code</label>
                  <input
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.divisionCode || ''}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, divisionCode: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Dispatch Email</label>
                  <input
                    type="email"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.contactEmail || ''}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, contactEmail: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Emergency Hotline</label>
                  <input
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.emergencyHotline || ''}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, emergencyHotline: e.target.value }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Min Inspection Pass (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.minInspectionPassScore ?? 75}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, minInspectionPassScore: Number(e.target.value) }))}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Patrol Reminder (hrs)</label>
                  <input
                    type="number"
                    min="1"
                    max="168"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.patrolReminderHours ?? 24}
                    onChange={(e) => setOrgSettings((p) => ({ ...p, patrolReminderHours: Number(e.target.value) }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Default Map Lat</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.defaultMapCenter?.lat ?? 21.5}
                    onChange={(e) =>
                      setOrgSettings((p) => ({
                        ...p,
                        defaultMapCenter: { ...(p.defaultMapCenter || {}), lat: Number(e.target.value) }
                      }))
                    }
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Default Map Lng</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.defaultMapCenter?.lng ?? 79.0}
                    onChange={(e) =>
                      setOrgSettings((p) => ({
                        ...p,
                        defaultMapCenter: { ...(p.defaultMapCenter || {}), lng: Number(e.target.value) }
                      }))
                    }
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-semibold">Map Zoom</label>
                  <input
                    type="number"
                    min="2"
                    max="18"
                    className="form-control"
                    disabled={!canManageOrg}
                    value={orgSettings.defaultMapCenter?.zoom ?? 5}
                    onChange={(e) =>
                      setOrgSettings((p) => ({
                        ...p,
                        defaultMapCenter: { ...(p.defaultMapCenter || {}), zoom: Number(e.target.value) }
                      }))
                    }
                  />
                </div>
                <div className="col-12">
                  <div className="form-check form-switch mb-1">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="fireEscalate"
                      disabled={!canManageOrg}
                      checked={Boolean(orgSettings.fireAlertAutoEscalate)}
                      onChange={(e) => setOrgSettings((p) => ({ ...p, fireAlertAutoEscalate: e.target.checked }))}
                    />
                    <label className="form-check-label small" htmlFor="fireEscalate">
                      Auto-escalate High/Extreme fire alerts
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="criticalNotify"
                      disabled={!canManageOrg}
                      checked={Boolean(orgSettings.criticalIncidentAutoNotify)}
                      onChange={(e) => setOrgSettings((p) => ({ ...p, criticalIncidentAutoNotify: e.target.checked }))}
                    />
                    <label className="form-check-label small" htmlFor="criticalNotify">
                      Auto-notify rangers on critical incidents
                    </label>
                  </div>
                </div>
              </div>
              {canManageOrg && (
                <button type="submit" className="btn eco-btn-primary mt-3" disabled={savingOrg}>
                  {savingOrg ? 'Saving...' : 'Save Organization Settings'}
                </button>
              )}
            </form>
          </div>
        </>
      )}

      {activeTab === 'ai' && (
        <AiKeyManagementPanel onUpdated={loadAuditLogs} />
      )}

      {activeTab === 'audit' && canManageOrg && (
        <div className="eco-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h6 className="fw-bold mb-0">System Audit Logs ({auditLogs.length})</h6>
            <div className="d-flex flex-wrap gap-2">
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ width: 190 }}
                placeholder="Search logs..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
              />
              <select
                className="form-select form-select-sm"
                style={{ width: 165 }}
                value={auditAction}
                onChange={(e) => setAuditAction(e.target.value)}
              >
                <option value="all">All Actions</option>
                {[
                  'CREATE',
                  'UPDATE',
                  'DELETE',
                  'UPLOAD',
                  'IMPORT',
                  'SETTINGS_UPDATE',
                  'AI_ANALYSIS',
                  'AI_REPORT',
                  'AI_KEY_UPDATE',
                  'AI_KEY_TEST_FAILED'
                ].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <select
                className="form-select form-select-sm"
                style={{ width: 150 }}
                value={auditResource}
                onChange={(e) => setAuditResource(e.target.value)}
              >
                <option value="all">All Modules</option>
                {[
                  'Forest',
                  'Wildlife',
                  'Incident',
                  'Officer',
                  'Patrol',
                  'Inspection',
                  'FireIncident',
                  'Document',
                  'GisFeature',
                  'Setting',
                  'AiConfig',
                  'User',
                  'Report'
                ].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table eco-table table-sm">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Module</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr><td colSpan="5" className="text-center text-muted py-4">No audit events recorded yet.</td></tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log._id}>
                      <td className="small text-muted text-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                      <td className="small">
                        {log.actorName} <span className="text-muted">({log.actorRole})</span>
                      </td>
                      <td>
                        <span className="badge text-bg-secondary">{log.action}</span>
                      </td>
                      <td className="small fw-semibold">{log.resource}</td>
                      <td className="small">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
