import React from 'react';
import CrudResourcePage from '../components/CrudResourcePage';
import DomainAiPanel from '../components/DomainAiPanel';
import { useAuth } from '../context/AuthContext';

export default function WildlifePage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  return (
    <CrudResourcePage
      title="Wildlife Management"
      subtitle="Track species populations, conservation status, and habitat conditions across reserves."
      icon="bi-feather"
      endpoint="/wildlife"
      canWrite={canWrite}
      canDelete={canDelete}
      topSlot={
        <DomainAiPanel
          domain="wildlife"
          title="AI Wildlife Population & Conservation Analysis"
          subtitle="Summarize tracked wildlife populations, threatened species, and habitat monitoring observations from MongoDB."
        />
      }
      searchPlaceholder="Search species by common or scientific name..."
      defaultForm={{
        commonName: '',
        scientificName: '',
        category: 'Mammal',
        forest: '',
        estimatedPopulation: '',
        conservationStatus: 'Least Concern',
        habitatStatus: 'Stable',
        notes: ''
      }}
      filters={[
        { key: 'category', label: 'Categories', options: ['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Insect', 'Flora'] },
        {
          key: 'conservationStatus',
          label: 'Conservation',
          options: ['Least Concern', 'Near Threatened', 'Vulnerable', 'Endangered', 'Critically Endangered']
        }
      ]}
      columns={[
        {
          key: 'commonName',
          label: 'Species',
          render: (r) => (
            <div>
              <div className="fw-semibold">{r.commonName}</div>
              <small className="text-muted fst-italic">{r.scientificName}</small>
            </div>
          )
        },
        { key: 'category', label: 'Category' },
        { key: 'forest', label: 'Forest Reserve', render: (r) => r.forest?.name || '—' },
        { key: 'estimatedPopulation', label: 'Population', render: (r) => r.estimatedPopulation?.toLocaleString() },
        { key: 'conservationStatus', label: 'Conservation', badge: true },
        { key: 'habitatStatus', label: 'Habitat', badge: true }
      ]}
      fields={[
        { name: 'commonName', label: 'Common Name', required: true },
        { name: 'scientificName', label: 'Scientific Name' },
        {
          name: 'category',
          label: 'Category',
          type: 'select',
          options: ['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Insect', 'Flora']
        },
        { name: 'forest', label: 'Forest Reserve', type: 'select', lookupEndpoint: '/forests', required: true },
        { name: 'estimatedPopulation', label: 'Estimated Population', type: 'number', min: 0, required: true },
        {
          name: 'conservationStatus',
          label: 'Conservation Status',
          type: 'select',
          options: ['Least Concern', 'Near Threatened', 'Vulnerable', 'Endangered', 'Critically Endangered']
        },
        { name: 'habitatStatus', label: 'Habitat Status', type: 'select', options: ['Stable', 'Fragmented', 'At Risk', 'Recovering'] },
        { name: 'notes', label: 'Field Notes', type: 'textarea', fullWidth: true }
      ]}
    />
  );
}
