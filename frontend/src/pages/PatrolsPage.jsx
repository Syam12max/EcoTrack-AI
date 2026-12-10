import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import DomainAiPanel from '../components/DomainAiPanel';
import { useAuth } from '../context/AuthContext';

export default function PatrolsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  return (
    <CrudResourcePage
      title="Patrol Management"
      subtitle="Schedule beat patrols, assign lead rangers, and record route findings."
      icon="bi-compass"
      endpoint="/patrols"
      canWrite={canWrite}
      canDelete={canDelete}
      topSlot={
        <DomainAiPanel
          domain="patrol"
          title="AI Patrol & Inspection Operational Analysis"
          subtitle="Generate patrol coverage summaries, inspection compliance observations, and operational insights from MongoDB."
        />
      }
      searchPlaceholder="Search patrols by code, sector, or findings..."
      defaultForm={{
        patrolCode: '',
        forest: '',
        leadOfficer: '',
        sector: '',
        scheduledDate: new Date().toISOString().slice(0, 10),
        teamSize: 4,
        distanceKm: 10,
        status: 'Scheduled',
        findings: ''
      }}
      filters={[
        { key: 'status', label: 'Statuses', options: ['Scheduled', 'In Progress', 'Completed', 'Cancelled'] }
      ]}
      columns={[
        { key: 'patrolCode', label: 'Patrol Code', render: (r) => <span className="fw-semibold">{r.patrolCode}</span> },
        { key: 'forest', label: 'Forest', render: (r) => r.forest?.name || '—' },
        { key: 'sector', label: 'Sector / Route' },
        { key: 'leadOfficer', label: 'Lead Officer', render: (r) => r.leadOfficer?.fullName || '—' },
        {
          key: 'scheduledDate',
          label: 'Date',
          render: (r) => (r.scheduledDate ? new Date(r.scheduledDate).toLocaleDateString() : '—')
        },
        { key: 'distanceKm', label: 'Distance', render: (r) => `${r.distanceKm || 0} km` },
        { key: 'status', label: 'Status', badge: true }
      ]}
      fields={[
        { name: 'patrolCode', label: 'Patrol Code', required: true, placeholder: 'e.g. PAT-2026-04' },
        { name: 'forest', label: 'Forest Reserve', type: 'select', lookupEndpoint: '/forests', required: true },
        { name: 'leadOfficer', label: 'Lead Officer', type: 'select', lookupEndpoint: '/officers', lookupLabel: 'fullName' },
        { name: 'sector', label: 'Sector / Route', required: true },
        { name: 'scheduledDate', label: 'Scheduled Date', type: 'date', required: true },
        { name: 'teamSize', label: 'Team Size', type: 'number', min: 1 },
        { name: 'distanceKm', label: 'Route Distance (km)', type: 'number', min: 0, step: 0.5 },
        { name: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'In Progress', 'Completed', 'Cancelled'] },
        { name: 'findings', label: 'Patrol Findings', type: 'textarea', fullWidth: true }
      ]}
    />
  );
}
