import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="spinner-border text-success" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container py-5">
        <div className="eco-card p-4 text-center">
          <i className="bi bi-shield-lock fs-1 text-danger" />
          <h4 className="mt-2">Access Restricted</h4>
          <p className="text-muted mb-0">
            Your role (<strong>{user.role}</strong>) does not have permission to view this module.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
