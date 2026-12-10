import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'admin@ecotrack.org', password: 'Password@123' },
  { label: 'Officer', email: 'officer@ecotrack.org', password: 'Password@123' },
  { label: 'Ranger', email: 'ranger@ecotrack.org', password: 'Password@123' },
  { label: 'Citizen', email: 'citizen@ecotrack.org', password: 'Password@123' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="eco-auth-bg">
      <div className="eco-card overflow-hidden w-100" style={{ maxWidth: 920 }}>
        <div className="row g-0">
          <div
            className="col-12 col-md-5 p-4 p-md-5 text-white d-flex flex-column justify-content-between"
            style={{ backgroundColor: '#0f2438' }}
          >
            <div>
              <div className="d-flex align-items-center gap-2 mb-4">
                <div className="eco-brand-icon">
                  <i className="bi bi-trees" />
                </div>
                <div>
                  <div className="fw-bold fs-5 lh-sm">EcoTrack AI</div>
                  <div className="small opacity-75">Enterprise Forest Suite</div>
                </div>
              </div>
              <h5 className="fw-bold mb-2">Forest Operations &amp; Conservation Platform</h5>
              <p className="small opacity-75 mb-0">
                Centralized command for reserve monitoring, GIS mapping, incident workflows, patrol dispatch, and Gemini AI insights.
              </p>
            </div>
            <div className="pt-4 mt-4 border-top border-light border-opacity-10 small opacity-75">
              <div><i className="bi bi-shield-lock me-2" />Role-Based Access Control</div>
              <div className="mt-1"><i className="bi bi-geo-alt me-2" />Live Leaflet &amp; GeoJSON GIS</div>
            </div>
          </div>

          <div className="col-12 col-md-7 p-4 p-md-5">
            <h4 className="fw-bold mb-1">Sign In</h4>
            <p className="text-muted small mb-4">Access your EcoTrack AI workspace</p>

            {error && <div className="alert alert-danger py-2 small">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  placeholder="name@ecotrack.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Password</label>
                <div className="input-group">
                  <input
                    type={showPw ? 'text' : 'password'}
                    className="form-control"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPw((v) => !v)}
                  >
                    <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
              </div>
              <button type="submit" className="btn eco-btn-primary w-100 py-2 fw-semibold" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-3 pt-3 border-top">
              <div className="small text-muted mb-2">Quick Demo Fill:</div>
              <div className="d-flex flex-wrap gap-1">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                    }}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 d-flex flex-wrap justify-content-between gap-2 small">
              <Link to="/register" className="text-primary fw-semibold text-decoration-none">
                Create Citizen Account
              </Link>
              <Link to="/public-report" className="text-muted text-decoration-none">
                Public Incident Report →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
