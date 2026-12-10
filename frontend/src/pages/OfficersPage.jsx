import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import { useAuth } from '../context/AuthContext';

export default function OfficersPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer');
  const canDelete = hasRole('admin');

  return (
    <CrudResourcePage
      title="Forest Officer Management"
      subtitle="Directory of range officers, wardens, deputy rangers, and beat guards."
      icon="bi-person-badge"
      endpoint="/officers"
      canWrite={canWrite}
      canDelete={canDelete}
      searchPlaceholder="Search officers by badge ID, name, or email..."
      defaultForm={{
        badgeId: '',
        fullName: '',
        rank: 'Forest Range Officer',
        email: '',
        phone: '',
        assignedForest: '',
        shift: 'Morning',
        status: 'Active'
      }}
      filters={[
        { key: 'rank', label: 'Ranks', options: ['Chief Conservator', 'Forest Range Officer', 'Deputy Ranger', 'Beat Guard', 'Wildlife Warden'] },
        { key: 'status', label: 'Statuses', options: ['Active', 'On Patrol', 'On Leave', 'Inactive'] }
      ]}
      columns={[
        { key: 'badgeId', label: 'Badge ID', render: (r) => <span className="fw-semibold">{r.badgeId}</span> },
        { key: 'fullName', label: 'Full Name' },
        { key: 'rank', label: 'Rank' },
        { key: 'assignedForest', label: 'Assigned Forest', render: (r) => r.assignedForest?.name || '—' },
        { key: 'shift', label: 'Shift' },
        { key: 'phone', label: 'Phone' },
        { key: 'status', label: 'Status', badge: true }
      ]}
      fields={[
        { name: 'badgeId', label: 'Badge ID', required: true, placeholder: 'e.g. ECO-OFF-105' },
        { name: 'fullName', label: 'Full Name', required: true },
        {
          name: 'rank',
          label: 'Rank',
          type: 'select',
          options: ['Chief Conservator', 'Forest Range Officer', 'Deputy Ranger', 'Beat Guard', 'Wildlife Warden']
        },
        { name: 'assignedForest', label: 'Assigned Forest', type: 'select', lookupEndpoint: '/forests' },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'phone', label: 'Phone', required: true },
        { name: 'shift', label: 'Shift', type: 'select', options: ['Morning', 'Afternoon', 'Night', 'Rotational'] },
        { name: 'status', label: 'Status', type: 'select', options: ['Active', 'On Patrol', 'On Leave', 'Inactive'] }
      ]}
    />
  );
}
