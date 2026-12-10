import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import DomainAiPanel from '../components/DomainAiPanel';
import { useAuth } from '../context/AuthContext';

export default function FirePage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  return (
    <CrudResourcePage
      title="Fire Management"
      subtitle="Monitor active wildfires, dispatch suppression crews, and track containment status."
      icon="bi-fire"
      endpoint="/fires"
      canWrite={canWrite}
      canDelete={canDelete}
      topSlot={
        <DomainAiPanel
          domain="fire"
          title="AI Fire Alert & Prevention Analysis"
          subtitle="Analyze active fire incidents, affected hectares, and recommended preventive actions from database records."
        />
      }
      searchPlaceholder="Search by alert code, sector, or deployed resources..."
      defaultForm={{
        forest: '',
        sectorLocation: '',
        severity: 'Moderate',
        status: 'Active',
        affectedHectares: 1,
        cause: 'Unknown',
        assignedOfficer: '',
        resourcesDeployed: '',
        notes: ''
      }}
      filters={[
        { key: 'status', label: 'Statuses', options: ['Active', 'Monitoring', 'Contained', 'Extinguished'] },
        { key: 'severity', label: 'Severities', options: ['Low', 'Moderate', 'High', 'Extreme'] }
      ]}
      columns={[
        { key: 'alertCode', label: 'Alert Code', render: (r) => <span className="fw-semibold text-danger">{r.alertCode}</span> },
        { key: 'forest', label: 'Forest', render: (r) => r.forest?.name || '—' },
        { key: 'sectorLocation', label: 'Sector Location' },
        { key: 'affectedHectares', label: 'Area (ha)' },
        { key: 'cause', label: 'Cause' },
        { key: 'severity', label: 'Severity', badge: true },
        { key: 'status', label: 'Status', badge: true }
      ]}
      fields={[
        { name: 'forest', label: 'Forest Reserve', type: 'select', lookupEndpoint: '/forests', required: true },
        { name: 'sectorLocation', label: 'Sector Location', required: true },
        { name: 'severity', label: 'Severity', type: 'select', options: ['Low', 'Moderate', 'High', 'Extreme'] },
        { name: 'status', label: 'Containment Status', type: 'select', options: ['Active', 'Monitoring', 'Contained', 'Extinguished'] },
        { name: 'affectedHectares', label: 'Affected Area (ha)', type: 'number', min: 0, step: 0.1 },
        {
          name: 'cause',
          label: 'Suspected Cause',
          type: 'select',
          options: ['Lightning', 'Human Negligence', 'Arson', 'Agricultural Burn', 'Unknown']
        },
        { name: 'assignedOfficer', label: 'Command Officer', type: 'select', lookupEndpoint: '/officers', lookupLabel: 'fullName' },
        { name: 'resourcesDeployed', label: 'Resources Deployed', placeholder: 'Fire tenders, guards, tankers...' },
        { name: 'notes', label: 'Suppression Notes', type: 'textarea', fullWidth: true }
      ]}
    />
  );
}
