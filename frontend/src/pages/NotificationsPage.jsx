import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';

export default function NotificationsPage() {
  const { hasRole } = useAuth();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (unreadOnly) params.set('unreadOnly', 'true');
      if (typeFilter !== 'all') params.set('type', typeFilter);
      const res = await api.get(`/notifications?${params.toString()}`);
      setItems(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, typeFilter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    loadNotifications();
  };

  const markAllRead = async () => {
    await api.put('/notifications/mark-all-read');
    loadNotifications();
  };

  const removeItem = async (id) => {
    await api.delete(`/notifications/${id}`);
    loadNotifications();
  };

  return (
    <div>
      <PageHeader
        icon="bi-bell"
        title="Notifications"
        subtitle={`${unreadCount} unread alerts & operational updates`}
        actions={
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={markAllRead}
            disabled={unreadCount === 0}
          >
            <i className="bi bi-check2-all me-1" /> Mark All Read
          </button>
        }
      />

      <div className="eco-card p-3 mb-3 d-flex flex-wrap gap-3 align-items-center">
        <div className="form-check form-switch mb-0">
          <input
            className="form-check-input"
            type="checkbox"
            id="unreadSwitch"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          <label className="form-check-label small" htmlFor="unreadSwitch">
            Unread only
          </label>
        </div>

        <select
          className="form-select form-select-sm"
          style={{ width: 180 }}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Types</option>
          {['Fire', 'Incident', 'Inspection', 'Patrol', 'Alert', 'System'].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="d-flex flex-column gap-2">
        {loading ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="eco-card p-3">
              <div className="eco-skeleton mb-2" style={{ width: '40%' }} />
              <div className="eco-skeleton" style={{ width: '75%' }} />
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="eco-card p-5 text-center text-muted">
            <i className="bi bi-bell-slash fs-2 d-block mb-2 opacity-50" />
            No notifications found.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n._id}
              className={`eco-card p-3 d-flex flex-wrap justify-content-between align-items-start gap-2 ${
                !n.isRead ? 'border-primary' : ''
              }`}
            >
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  {!n.isRead && <span className="badge text-bg-primary">New</span>}
                  <StatusBadge value={n.priority} />
                  <span className="badge text-bg-secondary">{n.type}</span>
                  <small className="text-muted">{new Date(n.createdAt).toLocaleString()}</small>
                </div>
                <div className="fw-bold">{n.title}</div>
                <div className="small text-muted">{n.message}</div>
              </div>
              <div className="d-flex gap-1">
                {n.relatedLink && (
                  <Link to={n.relatedLink} className="btn btn-sm btn-outline-primary">
                    Open
                  </Link>
                )}
                {!n.isRead && (
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => markRead(n._id)}>
                    Mark Read
                  </button>
                )}
                {hasRole('admin', 'superadmin', 'officer') && (
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeItem(n._id)}>
                    <i className="bi bi-trash" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
