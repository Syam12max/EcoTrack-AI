import React from 'react';

const STATUS_MAP = {
  // Positive / Healthy
  Healthy: 'success',
  Protected: 'info',
  Operational: 'success',
  Stable: 'success',
  Recovering: 'info',
  Completed: 'success',
  Passed: 'success',
  Resolved: 'success',
  Closed: 'secondary',
  Extinguished: 'success',
  Active: 'success',
  'Least Concern': 'success',
  Low: 'success',

  // Warning / In Progress
  Watch: 'warning',
  Monitoring: 'warning',
  Contained: 'info',
  'In Progress': 'primary',
  Investigating: 'warning',
  Scheduled: 'info',
  Pending: 'warning',
  'In Review': 'info',
  Moderate: 'warning',
  Medium: 'warning',
  'Near Threatened': 'warning',
  Vulnerable: 'warning',
  Fragmented: 'warning',
  Maintenance: 'warning',
  'On Patrol': 'primary',
  'On Leave': 'secondary',
  Draft: 'secondary',

  // Critical / Danger
  Critical: 'danger',
  Extreme: 'danger',
  High: 'danger',
  Endangered: 'danger',
  'Critically Endangered': 'danger',
  'At Risk': 'danger',
  'Action Required': 'danger',
  Reported: 'danger',
  Alert: 'danger',
  Restricted: 'danger',
  Cancelled: 'secondary',
  Inactive: 'secondary',
  Archived: 'secondary'
};

export default function StatusBadge({ value }) {
  const variant = STATUS_MAP[value] || 'secondary';
  return <span className={`badge text-bg-${variant}`}>{value || '—'}</span>;
}
