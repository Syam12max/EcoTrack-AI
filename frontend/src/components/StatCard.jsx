import React from 'react';

export default function StatCard({ title, value, subtitle, icon, color = '#2d6a4f', bg = 'rgba(45,106,79,0.12)' }) {
  return (
    <div className="eco-stat-card h-100 d-flex align-items-center justify-content-between gap-3">
      <div>
        <div className="text-muted small fw-semibold text-uppercase">{title}</div>
        <div className="fs-3 fw-bold mt-1">{value}</div>
        {subtitle && <div className="text-muted small mt-1">{subtitle}</div>}
      </div>
      <div className="eco-stat-icon flex-shrink-0" style={{ color, backgroundColor: bg }}>
        <i className={`bi ${icon}`} />
      </div>
    </div>
  );
}
