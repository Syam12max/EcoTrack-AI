import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import { useAuth } from '../context/AuthContext';

export default function InspectionsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  return (
    <CrudResourcePage
      title="Inspection Management"
      subtitle="Conduct ecological audits, boundary checks, and fire readiness inspections."
      icon="bi-clipboard-check"
      endpoint="/inspections"
      canWrite={canWrite}
      canDelete={canDelete}
      searchPlaceholder="Search inspections by title or findings..."
      defaultForm={{
        title: '',
        forest: '',
        inspector: '',
        inspectionType: 'Ecological Health',
        inspectionDate: new Date().toISOString().slice(0, 10),
        complianceScore: 85,
        status: 'Pending',
        findings: '',
        recommendations: ''
      }}
      filters={[
        { key: 'status', label: 'Statuses', options: ['Pending', 'In Review', 'Passed', 'Action Required'] },
        {
          key: 'inspectionType',
          label: 'Types',
          options: ['Ecological Health', 'Boundary & Fencing', 'Fire Readiness', 'Wildlife Corridor', 'Timber Audit']
        }
      ]}
      columns={[
        { key: 'title', label: 'Inspection Title', render: (r) => <span className="fw-semibold">{r.title}</span> },
        { key: 'forest', label: 'Forest', render: (r) => r.forest?.name || '—' },
        { key: 'inspectionType', label: 'Type' },
        { key: 'inspector', label: 'Inspector', render: (r) => r.inspector?.fullName || '—' },
        { key: 'complianceScore', label: 'Score', render: (r) => `${r.complianceScore ?? 0}%` },
        { key: 'status', label: 'Status', badge: true }
      ]}
      fields={[
        { name: 'title', label: 'Inspection Title', required: true, fullWidth: true },
        { name: 'forest', label: 'Forest Reserve', type: 'select', lookupEndpoint: '/forests', required: true },
        { name: 'inspector', label: 'Inspector', type: 'select', lookupEndpoint: '/officers', lookupLabel: 'fullName' },
        {
          name: 'inspectionType',
          label: 'Inspection Type',
          type: 'select',
          options: ['Ecological Health', 'Boundary & Fencing', 'Fire Readiness', 'Wildlife Corridor', 'Timber Audit']
        },
        { name: 'inspectionDate', label: 'Inspection Date', type: 'date', required: true },
        { name: 'complianceScore', label: 'Compliance Score (%)', type: 'number', min: 0, max: 100 },
        { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'In Review', 'Passed', 'Action Required'] },
        { name: 'findings', label: 'Findings', type: 'textarea', fullWidth: true },
        { name: 'recommendations', label: 'Recommendations', type: 'textarea', fullWidth: true }
      ]}
    />
  );
}
