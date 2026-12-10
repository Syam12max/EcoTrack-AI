import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { ECO_PALETTE, ECO_SERIES_COLORS, buildBarLineOptions, buildPieDoughnutOptions } from '../utils/chartConfig';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function DashboardPage() {
  const { theme } = useTheme();
  const { hasRole } = useAuth();
  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [gisMarkers, setGisMarkers] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/summary'),
      api.get('/notifications').catch(() => ({ data: { data: [] } })),
      api.get('/gis/markers/all').catch(() => ({ data: null }))
    ])
      .then(([dashRes, notifRes, gisRes]) => {
        setData(dashRes.data);
        setNotifications((notifRes.data?.data || []).slice(0, 4));
        setGisMarkers(gisRes.data);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard summary'))
      .finally(() => setLoading(false));
  }, []);

  // Render live GIS Map Preview in Dashboard
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || !gisMarkers) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.5, 79.0],
      zoom: 4,
      scrollWheelZoom: false
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    (gisMarkers.forests || []).forEach((f) => {
      if (!f.coordinates?.lat || !f.coordinates?.lng) return;
      L.circleMarker([f.coordinates.lat, f.coordinates.lng], {
        radius: 7,
        color: '#15803d',
        fillColor: '#15803d',
        fillOpacity: 0.75
      })
        .bindPopup(`<strong>${f.name}</strong><br/>Status: ${f.status}`)
        .addTo(map);
    });

    (gisMarkers.gisFeatures || []).forEach((g) => {
      if (g.latitude == null || g.longitude == null) return;
      L.circleMarker([g.latitude, g.longitude], {
        radius: 5,
        color: '#1d4ed8',
        fillColor: '#3b82f6',
        fillOpacity: 0.8
      })
        .bindPopup(`<strong>${g.name}</strong><br/>${g.featureType}`)
        .addTo(map);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [gisMarkers]);

  if (loading) {
    return (
      <div>
        <div className="row g-3 mb-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="col-12 col-sm-6 col-xl-4">
              <div className="eco-stat-card">
                <div className="eco-skeleton mb-2" style={{ width: '50%' }} />
                <div className="eco-skeleton mb-2" style={{ width: '35%', height: 24 }} />
                <div className="eco-skeleton" style={{ width: '70%' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) return <div className="alert alert-danger">{error}</div>;

  const { stats, charts, recentIncidents, activeFires } = data;

  const incidentCategoryChart = {
    labels: charts.incidentsByCategory.map((c) => c._id || 'Other'),
    datasets: [
      {
        label: 'Incidents',
        data: charts.incidentsByCategory.map((c) => c.count),
        backgroundColor: ECO_PALETTE.navyMid,
        borderRadius: 6,
        maxBarThickness: 40
      }
    ]
  };

  const wildlifeChart = {
    labels: charts.wildlifeByStatus.map((w) => w._id || 'Unknown'),
    datasets: [
      {
        data: charts.wildlifeByStatus.map((w) => w.count),
        backgroundColor: ECO_SERIES_COLORS,
        borderWidth: 0
      }
    ]
  };

  const patrolChart = {
    labels: (charts.patrolsByStatus || []).map((p) => p._id || 'Unknown'),
    datasets: [
      {
        data: (charts.patrolsByStatus || []).map((p) => p.count),
        backgroundColor: ['#1d4ed8', '#b45309', '#15803d', '#64748b'],
        borderWidth: 0
      }
    ]
  };

  return (
    <div>
      <PageHeader
        icon="bi-speedometer2"
        title="Enterprise Command Dashboard"
        subtitle="Real-time forest conservation, operations, GIS telemetry, and Gemini AI command center."
        actions={
          <>
            <Link to="/ai-assistant" className="btn eco-btn-navy btn-sm">
              <i className="bi bi-chat-dots me-1" /> Ask AI Assistant
            </Link>
            <Link to="/citizen-report" className="btn btn-outline-primary btn-sm">
              <i className="bi bi-megaphone me-1" /> Submit Incident
            </Link>
            <Link to="/fire" className="btn btn-danger btn-sm">
              <i className="bi bi-fire me-1" /> Fire Alerts ({stats.activeFireCount})
            </Link>
          </>
        }
      />

      {/* 6 Enterprise KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Forest Area & Reserves"
            value={`${stats.totalAreaHectares.toLocaleString()} ha`}
            subtitle={`${stats.forestCount} reserves · ${stats.avgCanopyCover}% avg canopy`}
            icon="bi-trees"
            color="#15803d"
            bg="rgba(21, 128, 61, 0.12)"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Active Incidents"
            value={stats.openIncidentCount}
            subtitle={`${stats.incidentCount} total incidents logged`}
            icon="bi-exclamation-triangle"
            color="#b45309"
            bg="rgba(180, 83, 9, 0.12)"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Active Fire Alerts"
            value={stats.activeFireCount}
            subtitle="Monitored & active wildfire sectors"
            icon="bi-fire"
            color="#b91c1c"
            bg="rgba(185, 28, 28, 0.12)"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Wildlife Monitoring"
            value={stats.wildlifeCount}
            subtitle="Tracked species across reserves"
            icon="bi-feather"
            color="#1d4ed8"
            bg="rgba(29, 78, 216, 0.12)"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Patrol Activity"
            value={stats.activePatrolCount}
            subtitle={`${stats.officerCount} forest officers in directory`}
            icon="bi-compass"
            color="#0f2438"
            bg="rgba(15, 36, 56, 0.1)"
          />
        </div>
        <div className="col-12 col-sm-6 col-xl-4">
          <StatCard
            title="Inspections & GIS"
            value={`${stats.inspectionCount} / ${stats.gisCount}`}
            subtitle="Field inspections / Saved GIS features"
            icon="bi-clipboard-check"
            color="#0369a1"
            bg="rgba(3, 105, 161, 0.12)"
          />
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="row g-2 mb-4">
        {[
          { to: '/gis', icon: 'bi-geo-alt', label: 'GIS Map & GPS', desc: 'Place & edit coordinates' },
          { to: '/reports', icon: 'bi-bar-chart-line', label: 'Analytics & PDF', desc: 'Export filtered reports', staff: true },
          { to: '/documents', icon: 'bi-folder2-open', label: 'Document Vault', desc: 'Upload & preview PDFs', staff: true },
          { to: '/ai-assistant', icon: 'bi-stars', label: 'AI Assistant', desc: 'English & తెలుగు insights' }
        ]
          .filter((a) => !a.staff || hasRole('admin', 'superadmin', 'officer', 'ranger'))
          .map((action) => (
            <div className="col-6 col-lg-3" key={action.to}>
              <Link to={action.to} className="eco-card p-3 d-flex align-items-center gap-3 text-decoration-none h-100">
                <div className="eco-page-icon" style={{ width: 38, height: 38 }}>
                  <i className={`bi ${action.icon}`} />
                </div>
                <div className="min-w-0">
                  <div className="fw-semibold small text-truncate">{action.label}</div>
                  <div className="text-muted text-truncate" style={{ fontSize: '0.75rem' }}>{action.desc}</div>
                </div>
              </Link>
            </div>
          ))}
      </div>

      {/* Charts + GIS Map Preview */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-5">
          <div className="eco-card p-3 h-100">
            <h6 className="fw-bold mb-3">Incidents by Category</h6>
            {charts.incidentsByCategory.length === 0 ? (
              <p className="text-muted small">No incident data yet.</p>
            ) : (
              <div style={{ height: 245 }}>
                <Bar data={incidentCategoryChart} options={buildBarLineOptions(theme)} />
              </div>
            )}
          </div>
        </div>
        <div className="col-12 col-md-6 col-lg-3">
          <div className="eco-card p-3 h-100">
            <h6 className="fw-bold mb-3">Wildlife Status</h6>
            {charts.wildlifeByStatus.length === 0 ? (
              <p className="text-muted small">No wildlife records yet.</p>
            ) : (
              <div style={{ height: 245 }}>
                <Doughnut data={wildlifeChart} options={buildPieDoughnutOptions(theme)} />
              </div>
            )}
          </div>
        </div>
        <div className="col-12 col-md-6 col-lg-4">
          <div className="eco-card p-3 h-100 d-flex flex-column">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">GIS Map Preview</h6>
              <Link to="/gis" className="small text-primary text-decoration-none">Open Full Map →</Link>
            </div>
            <div ref={mapContainerRef} style={{ height: 245, width: '100%', borderRadius: 8, zIndex: 1 }} />
          </div>
        </div>
      </div>

      {/* Recent Activities, Fires, Patrols & Notifications */}
      <div className="row g-3">
        <div className="col-12 col-lg-5">
          <div className="eco-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">Recent Forest Incidents</h6>
              <Link to="/incidents" className="small text-primary text-decoration-none">View all →</Link>
            </div>
            <div className="table-responsive">
              <table className="table eco-table table-sm">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title</th>
                    <th>Severity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentIncidents.map((inc) => (
                    <tr key={inc._id}>
                      <td className="fw-semibold small">{inc.trackingCode}</td>
                      <td>
                        <div className="small fw-semibold">{inc.title}</div>
                        <small className="text-muted">{inc.forest?.name || inc.locationText}</small>
                      </td>
                      <td><StatusBadge value={inc.severity} /></td>
                      <td><StatusBadge value={inc.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          <div className="eco-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">Active Fires &amp; Patrols</h6>
              <Link to="/fire" className="small text-danger text-decoration-none">Manage →</Link>
            </div>
            {activeFires.length === 0 ? (
              <p className="text-muted small">No active fire alerts.</p>
            ) : (
              <div className="d-flex flex-column gap-2 mb-3">
                {activeFires.map((fire) => (
                  <div key={fire._id} className="p-2 rounded border d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-semibold small">{fire.alertCode} · {fire.forest?.name || 'Reserve'}</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        {fire.sectorLocation} ({fire.affectedHectares} ha)
                      </div>
                    </div>
                    <StatusBadge value={fire.status} />
                  </div>
                ))}
              </div>
            )}
            {(charts.patrolsByStatus || []).length > 0 && (
              <div style={{ height: 150 }}>
                <Doughnut data={patrolChart} options={buildPieDoughnutOptions(theme)} />
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-md-6 col-lg-3">
          <div className="eco-card p-3 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="fw-bold mb-0">Notifications</h6>
              <Link to="/notifications" className="small text-primary text-decoration-none">All →</Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-muted small mb-0">All caught up.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {notifications.map((n) => (
                  <div key={n._id} className="p-2 rounded border small" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <StatusBadge value={n.priority} />
                      <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="fw-semibold text-truncate">{n.title}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
