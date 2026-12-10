import React from 'react';
import PageHeader from '../components/PageHeader';
import AiKeyManagementPanel from '../components/AiKeyManagementPanel';

export default function AiConfigPage() {
  return (
    <div style={{ maxWidth: 1040 }}>
      <PageHeader
        icon="bi-sliders"
        title="AI Configuration"
        subtitle="Manage Google Gemini API credentials, encryption status, and runtime connectivity."
      />
      <AiKeyManagementPanel />
    </div>
  );
}
