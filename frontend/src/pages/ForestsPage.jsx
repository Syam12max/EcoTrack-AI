import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import DomainAiPanel from '../components/DomainAiPanel';
import { useAuth } from '../context/AuthContext';

export default function ForestsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  return (
    <CrudResourcePage
      title="Forest Management"
      subtitle="Manage protected forest reserves, canopy metrics, and health classifications."
      icon="bi-tree"
      endpoint="/forests"
      canWrite={canWrite}
      canDelete={canDelete}
      topSlot={
        <DomainAiPanel
          domain="forest"
          title="AI Forest Condition & Conservation Analysis"
          subtitle="Generate canopy coverage observations, incident summaries, and conservation recommendations from live forest records."
        />
      }
      searchPlaceholder="Search forests by name, code, or region..."
      defaultForm={{
        name: '',
        code: '',
        region: '',
        forestType: 'Reserve',
        areaHectares: '',
        canopyCoverPercent: 75,
        status: 'Healthy',
        description: ''
      }}
      filters={[
        { key: 'status', label: 'Statuses', options: ['Healthy', 'Protected', 'Watch', 'Critical'] },
        { key: 'forestType', label: 'Types', options: ['Tropical', 'Temperate', 'Mangrove', 'Alpine', 'Dry Deciduous', 'Reserve'] }
      ]}
      columns={[
        { key: 'code', label: 'Code', render: (r) => <span className="fw-semibold">{r.code}</span> },
        { key: 'name', label: 'Forest Name' },
        { key: 'region', label: 'Region' },
        { key: 'forestType', label: 'Type' },
        { key: 'areaHectares', label: 'Area (ha)', render: (r) => r.areaHectares?.toLocaleString() },
        { key: 'canopyCoverPercent', label: 'Canopy %', render: (r) => `${r.canopyCoverPercent ?? 0}%` },
        { key: 'status', label: 'Status', badge: true }
      ]}
      fields={[
        { name: 'name', label: 'Forest Name', required: true },
        { name: 'code', label: 'Forest Code', required: true, placeholder: 'e.g. NBR-01' },
        { name: 'region', label: 'Region', required: true },
        {
          name: 'forestType',
          label: 'Forest Type',
          type: 'select',
          options: ['Tropical', 'Temperate', 'Mangrove', 'Alpine', 'Dry Deciduous', 'Reserve']
        },
        { name: 'areaHectares', label: 'Area (Hectares)', type: 'number', min: 1, required: true },
        { name: 'canopyCoverPercent', label: 'Canopy Cover (%)', type: 'number', min: 0, max: 100 },
        { name: 'status', label: 'Health Status', type: 'select', options: ['Healthy', 'Protected', 'Watch', 'Critical'] },
        { name: 'description', label: 'Description', type: 'textarea', fullWidth: true }
      ]}
    />
  );
}
