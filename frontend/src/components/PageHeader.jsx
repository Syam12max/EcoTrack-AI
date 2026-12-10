import React from 'react';

export default function PageHeader({ icon, title, subtitle, actions = null }) {
  return (
    <div className="eco-page-header">
      <div className="d-flex align-items-center gap-3">
        {icon && (
          <div className="eco-page-icon">
            <i className={`bi ${icon}`} />
          </div>
        )}
        <div>
          <h4 className="fw-bold mb-0">{title}</h4>
          {subtitle && <p className="text-muted small mb-0">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="d-flex flex-wrap align-items-center gap-2">{actions}</div>}
    </div>
  );
}
