import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';
import StatusBadge from './StatusBadge';

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: 'bi-speedometer2', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/ai-assistant', label: 'EcoTrack AI Assistant', icon: 'bi-chat-dots', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/notifications', label: 'Notifications', icon: 'bi-bell', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'], badge: true }
    ]
  },
  {
    label: 'Ecosystem & GIS',
    items: [
      { to: '/forests', label: 'Forest Management', icon: 'bi-tree', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/wildlife', label: 'Wildlife Management', icon: 'bi-feather', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/gis', label: 'GIS Map Management', icon: 'bi-geo-alt', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] }
    ]
  },
  {
    label: 'Operations & Safety',
    items: [
      { to: '/incidents', label: 'Forest Incidents', icon: 'bi-exclamation-triangle', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/fire', label: 'Fire Management', icon: 'bi-fire', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/patrols', label: 'Patrol Management', icon: 'bi-compass', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/inspections', label: 'Inspections', icon: 'bi-clipboard-check', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/officers', label: 'Forest Officers', icon: 'bi-person-badge', roles: ['admin', 'superadmin', 'officer', 'ranger'] }
    ]
  },
  {
    label: 'Citizen Portal',
    items: [
      { to: '/citizen-report', label: 'Report Incident', icon: 'bi-megaphone', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/track-report', label: 'Track Report', icon: 'bi-search', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] }
    ]
  },
  {
    label: 'Insights & Admin',
    items: [
      { to: '/reports', label: 'Reports & Analytics', icon: 'bi-bar-chart-line', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/documents', label: 'Documents', icon: 'bi-folder2-open', roles: ['admin', 'superadmin', 'officer', 'ranger'] },
      { to: '/users', label: 'User Management', icon: 'bi-people', roles: ['admin', 'superadmin'] },
      { to: '/ai-config', label: 'AI Configuration', icon: 'bi-key', roles: ['admin', 'superadmin'] },
      { to: '/settings', label: 'Settings', icon: 'bi-gear', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] },
      { to: '/profile', label: 'User Profile', icon: 'bi-person-circle', roles: ['admin', 'superadmin', 'officer', 'ranger', 'citizen'] }
    ]
  }
];

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';
}

export default function Layout() {
  const { user, logout, hasRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem('ecotrack_sidebar_collapsed') === 'true');
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const fetchNotifications = useCallback(() => {
    api
      .get('/notifications')
      .then((res) => {
        setUnreadCount(res.data.unreadCount || 0);
        setRecentNotifications((res.data.data || []).slice(0, 5));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, location.pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('ecotrack_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleMarkRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    fetchNotifications();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Resolve current breadcrumb
  let activeSection = 'Overview';
  let activePage = 'Dashboard';
  for (const sec of NAV_SECTIONS) {
    const match = sec.items.find((it) => it.to === location.pathname);
    if (match) {
      activeSection = sec.label;
      activePage = match.label;
      break;
    }
  }

  return (
    <div className="eco-shell">
      {sidebarOpen && <div className="eco-backdrop d-lg-none" onClick={() => setSidebarOpen(false)} />}

      <aside className={`eco-sidebar ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="eco-sidebar-brand">
          <div className="eco-brand-icon">
            <i className="bi bi-trees" />
          </div>
          {!sidebarCollapsed && (
            <div className="overflow-hidden">
              <div className="fw-bold text-white lh-sm text-truncate">EcoTrack AI</div>
              <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>Enterprise Forest Suite</div>
            </div>
          )}
        </div>

        <div className="eco-nav-scroll">
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter((item) => !user || item.roles.includes(user.role));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.label}>
                <div className="eco-nav-section" title={section.label}>
                  {sidebarCollapsed ? '•••' : section.label}
                </div>
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setSidebarOpen(false)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) => `eco-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <i className={`bi ${item.icon}`} />
                    {!sidebarCollapsed && <span className="flex-grow-1 text-truncate">{item.label}</span>}
                    {!sidebarCollapsed && item.badge && unreadCount > 0 && (
                      <span className="badge rounded-pill text-bg-danger">{unreadCount}</span>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      <div className="eco-main">
        <header className="eco-topbar">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-none d-lg-inline-flex"
              onClick={toggleCollapse}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <i className={`bi ${sidebarCollapsed ? 'bi-layout-sidebar' : 'bi-layout-sidebar-inset'}`} />
            </button>

            <nav aria-label="breadcrumb" className="d-none sm-block d-sm-block">
              <ol className="breadcrumb mb-0 small">
                <li className="breadcrumb-item">
                  <Link to="/" className="text-decoration-none text-muted">EcoTrack</Link>
                </li>
                <li className="breadcrumb-item text-muted d-none d-md-inline">{activeSection}</li>
                <li className="breadcrumb-item active fw-semibold" aria-current="page">
                  {activePage}
                </li>
              </ol>
            </nav>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={toggleTheme}
              title="Toggle Light / Dark theme"
            >
              <i className={`bi ${theme === 'dark' ? 'bi-sun-fill text-warning' : 'bi-moon-stars'}`} />
              <span className="ms-1 d-none d-md-inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            {/* Global Notification Dropdown Panel */}
            <div className="position-relative" ref={notifRef}>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm position-relative"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
              >
                <i className="bi bi-bell" />
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="eco-dropdown-panel p-3" style={{ width: 320 }}>
                  <div className="d-flex justify-content-between align-items-center pb-2 mb-2 border-bottom">
                    <span className="fw-bold small">Notifications ({unreadCount} unread)</span>
                    <Link
                      to="/notifications"
                      className="small text-primary text-decoration-none"
                      onClick={() => setNotifOpen(false)}
                    >
                      View all
                    </Link>
                  </div>
                  {recentNotifications.length === 0 ? (
                    <div className="text-muted small py-2 text-center">No notifications</div>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {recentNotifications.map((n) => (
                        <div key={n._id} className="p-2 rounded border small" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <StatusBadge value={n.priority} />
                            {!n.isRead && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm p-0 text-decoration-none"
                                onClick={() => handleMarkRead(n._id)}
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <div className="fw-semibold text-truncate">{n.title}</div>
                          <div className="text-muted text-truncate">{n.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modern User Profile Dropdown Menu */}
            <div className="position-relative" ref={profileRef}>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-2"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
              >
                <span className="eco-avatar" style={{ width: 26, height: 26, fontSize: '0.68rem' }}>
                  {getInitials(user?.name)}
                </span>
                <span className="d-none d-sm-inline small fw-semibold">{user?.name}</span>
                <i className="bi bi-chevron-down small" />
              </button>

              {profileOpen && (
                <div className="eco-dropdown-panel p-2" style={{ width: 230 }}>
                  <div className="px-2 py-2 border-bottom mb-1">
                    <div className="fw-bold small text-truncate">{user?.name}</div>
                    <div className="text-muted text-truncate" style={{ fontSize: '0.75rem' }}>{user?.email}</div>
                    <span className="badge text-bg-primary text-uppercase mt-1" style={{ fontSize: '0.65rem' }}>
                      {user?.role}
                    </span>
                  </div>
                  <Link
                    to="/profile"
                    className="dropdown-item rounded px-2 py-1 small"
                    onClick={() => setProfileOpen(false)}
                  >
                    <i className="bi bi-person-circle me-2" /> User Profile
                  </Link>
                  <Link
                    to="/settings"
                    className="dropdown-item rounded px-2 py-1 small"
                    onClick={() => setProfileOpen(false)}
                  >
                    <i className="bi bi-gear me-2" /> Settings
                  </Link>
                  {hasRole('admin', 'superadmin') && (
                    <Link
                      to="/ai-config"
                      className="dropdown-item rounded px-2 py-1 small"
                      onClick={() => setProfileOpen(false)}
                    >
                      <i className="bi bi-key me-2" /> AI Configuration
                    </Link>
                  )}
                  <div className="border-top my-1" />
                  <button
                    type="button"
                    className="dropdown-item rounded px-2 py-1 small text-danger"
                    onClick={handleLogout}
                  >
                    <i className="bi bi-box-arrow-right me-2" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="eco-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
