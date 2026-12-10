import React, { useCallback, useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Doughnut, Line, Pie } from 'react-chartjs-2';
import ReactMarkdown from 'react-markdown';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';
import StatCard from '../components/StatCard';
import PageHeader from '../components/PageHeader';
import { ECO_PALETTE, ECO_SERIES_COLORS, buildBarLineOptions, buildPieDoughnutOptions } from '../utils/chartConfig';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend);

const REPORT_TYPES = [
  'Forest Management Report',
  'Wildlife Conservation Report',
  'Forest Incident Report',
  'Fire Management Report',
  'Patrol Activity Report',
  'Monthly Operational Summary'
];

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map((h) => escapeCsvCell(h.label)).join(','),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(h.get(r))).join(','))
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { theme } = useTheme();
  const [forestsList, setForestsList] = useState([]);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    forest: 'all',
    category: 'all',
    severity: 'all'
  });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // AI Report Assistant State
  const [aiReportType, setAiReportType] = useState('Monthly Operational Summary');
  const [aiLang, setAiLang] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState(null);
  const [aiError, setAiError] = useState('');

  const fetchReport = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v && v !== 'all') params.set(k, v);
      });
      const res = await api.get(`/reports/summary?${params.toString()}`);
      setReport(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.get('/forests').then((res) => setForestsList(res.data.data || [])).catch(() => {});
    fetchReport(filters);
  }, [fetchReport]);

  const handleApply = (e) => {
    e.preventDefault();
    fetchReport(filters);
  };

  const handleReset = () => {
    const clean = { startDate: '', endDate: '', forest: 'all', category: 'all', severity: 'all' };
    setFilters(clean);
    fetchReport(clean);
  };

  const generateAiReport = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await api.post('/ai/reports/generate', {
        reportType: aiReportType,
        startDate: filters.startDate,
        endDate: filters.endDate,
        forest: filters.forest,
        language: aiLang
      });
      setAiReport(res.data);
    } catch (err) {
      setAiError(err.response?.data?.message || 'Unable to generate AI Report.');
    } finally {
      setAiLoading(false);
    }
  };

  const exportIncidentsCsv = () => {
    if (!report) return;
    downloadCsv(
      'ecotrack_incidents_filtered.csv',
      [
        { label: 'Tracking Code', get: (i) => i.trackingCode },
        { label: 'Title', get: (i) => i.title },
        { label: 'Category', get: (i) => i.category },
        { label: 'Severity', get: (i) => i.severity },
        { label: 'Status', get: (i) => i.status },
        { label: 'Forest', get: (i) => i.forest?.name || '' },
        { label: 'Location', get: (i) => i.locationText },
        { label: 'Reported At', get: (i) => (i.reportedAt ? new Date(i.reportedAt).toISOString().slice(0, 10) : '') }
      ],
      report.tables.incidents
    );
  };

  const exportForestsCsv = () => {
    if (!report) return;
    downloadCsv(
      'ecotrack_forests_filtered.csv',
      [
        { label: 'Code', get: (f) => f.code },
        { label: 'Forest Name', get: (f) => f.name },
        { label: 'Region', get: (f) => f.region },
        { label: 'Type', get: (f) => f.forestType },
        { label: 'Area (ha)', get: (f) => f.areaHectares },
        { label: 'Canopy %', get: (f) => f.canopyCoverPercent },
        { label: 'Status', get: (f) => f.status }
      ],
      report.tables.forests
    );
  };

  const exportPatrolsCsv = () => {
    if (!report) return;
    downloadCsv(
      'ecotrack_patrols_filtered.csv',
      [
        { label: 'Patrol Code', get: (p) => p.patrolCode },
        { label: 'Forest', get: (p) => p.forest?.name || '' },
        { label: 'Sector', get: (p) => p.sector },
        { label: 'Lead Officer', get: (p) => p.leadOfficer?.fullName || '' },
        { label: 'Distance (km)', get: (p) => p.distanceKm },
        { label: 'Status', get: (p) => p.status },
        { label: 'Date', get: (p) => (p.scheduledDate ? new Date(p.scheduledDate).toISOString().slice(0, 10) : '') }
      ],
      report.tables.patrols
    );
  };

  const exportPdfReport = () => {
    if (!report) return;
    const doc = new jsPDF();
    const { kpis, tables } = report;

    doc.setFontSize(17);
    doc.setTextColor(27, 67, 50);
    doc.text('EcoTrack AI - Forest Operations & Analytics Report', 14, 18);

    doc.setFontSize(9.5);
    doc.setTextColor(80);
    const rangeLabel = `Date Range: ${filters.startDate || 'All'} to ${filters.endDate || 'Present'} | Severity: ${filters.severity} | Generated: ${new Date().toLocaleString()}`;
    doc.text(rangeLabel, 14, 25);

    autoTable(doc, {
      startY: 31,
      head: [['Metric', 'Value', 'Metric', 'Value']],
      body: [
        ['Forest Reserves', String(kpis.forestCount), 'Total Area (ha)', kpis.totalAreaHectares.toLocaleString()],
        ['Avg Canopy Cover', `${kpis.avgCanopyCover}%`, 'Open / Total Incidents', `${kpis.openIncidents} / ${kpis.totalIncidents}`],
        ['Active / Total Fires', `${kpis.activeFires} / ${kpis.totalFires}`, 'Completed / Total Patrols', `${kpis.completedPatrols} / ${kpis.totalPatrols}`],
        ['Inspections', String(kpis.totalInspections), 'Avg Compliance Score', `${kpis.avgComplianceScore}%`]
      ],
      headStyles: { fillColor: [45, 106, 79] }
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Code', 'Forest Name', 'Region', 'Area (ha)', 'Canopy %', 'Status']],
      body: tables.forests.map((f) => [f.code, f.name, f.region, f.areaHectares, `${f.canopyCoverPercent}%`, f.status]),
      headStyles: { fillColor: [15, 36, 56] }
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Tracking Code', 'Incident', 'Category', 'Severity', 'Status']],
      body: tables.incidents.slice(0, 25).map((i) => [i.trackingCode, i.title, i.category, i.severity, i.status]),
      headStyles: { fillColor: [185, 28, 28] }
    });

    if (aiReport?.reportMarkdown) {
      doc.addPage();
      doc.setFontSize(14);
      doc.setTextColor(15, 36, 56);
      doc.text(`AI Report Assistant: ${aiReport.reportType}`, 14, 18);
      doc.setFontSize(9.5);
      doc.setTextColor(50);
      const lines = doc.splitTextToSize(aiReport.reportMarkdown.replace(/[*#`]/g, ''), 180);
      doc.text(lines, 14, 26);
    }

    doc.save('EcoTrack_AI_Analytics_Report.pdf');
  };

  return (
    <div>
      <PageHeader
        icon="bi-bar-chart-line"
        title="Reports & Analytics"
        subtitle="MongoDB-backed analytics across 8 operational charts with date-range filters, CSV/PDF exports, and AI Report Assistant."
        actions={
          <>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportForestsCsv} disabled={!report}>
              <i className="bi bi-filetype-csv me-1" /> Forests CSV
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportIncidentsCsv} disabled={!report}>
              <i className="bi bi-filetype-csv me-1" /> Incidents CSV
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportPatrolsCsv} disabled={!report}>
              <i className="bi bi-filetype-csv me-1" /> Patrols CSV
            </button>
            <button type="button" className="btn eco-btn-primary btn-sm" onClick={exportPdfReport} disabled={!report}>
              <i className="bi bi-file-earmark-pdf me-1" /> Export PDF Report
            </button>
          </>
        }
      />

      {/* Filters Bar */}
      <form onSubmit={handleApply} className="eco-card p-3 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">Start Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">End Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-semibold mb-1">Forest Reserve</label>
            <select
              className="form-select form-select-sm"
              value={filters.forest}
              onChange={(e) => setFilters((p) => ({ ...p, forest: e.target.value }))}
            >
              <option value="all">All Forests</option>
              {forestsList.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">Category</label>
            <select
              className="form-select form-select-sm"
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="all">All Categories</option>
              {['Illegal Logging', 'Poaching', 'Encroachment', 'Pollution', 'Wildlife Injury', 'Illegal Mining', 'Fence Breach', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-1">
            <label className="form-label small fw-semibold mb-1">Severity</label>
            <select
              className="form-select form-select-sm"
              value={filters.severity}
              onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value }))}
            >
              <option value="all">All</option>
              {['Low', 'Medium', 'High', 'Critical'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-12 col-md-2 d-flex gap-2">
            <button type="submit" className="btn eco-btn-primary btn-sm flex-grow-1">Apply</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleReset}>Reset</button>
          </div>
        </div>
      </form>

      {/* AI Report Assistant */}
      <div className="eco-card p-3 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h6 className="fw-bold mb-0">
              <i className="bi bi-stars text-success me-2" />
              AI Report Assistant
            </h6>
            <small className="text-muted">
              Generate structured narratives from filtered MongoDB records (Facts separated from AI recommendations).
            </small>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <select
              className="form-select form-select-sm"
              style={{ width: 225 }}
              value={aiReportType}
              onChange={(e) => setAiReportType(e.target.value)}
            >
              {REPORT_TYPES.map((rt) => <option key={rt} value={rt}>{rt}</option>)}
            </select>
            <select
              className="form-select form-select-sm"
              style={{ width: 125 }}
              value={aiLang}
              onChange={(e) => setAiLang(e.target.value)}
            >
              <option value="en">English</option>
              <option value="te">తెలుగు</option>
            </select>
            <button type="button" className="btn eco-btn-navy btn-sm" onClick={generateAiReport} disabled={aiLoading}>
              {aiLoading ? 'Generating...' : 'Generate AI Report'}
            </button>
          </div>
        </div>

        {aiError && <div className="alert alert-warning py-2 small mt-3 mb-0">{aiError}</div>}

        {aiReport && (
          <div className="mt-3 p-3 rounded border" style={{ backgroundColor: 'var(--eco-surface-alt)' }}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div>
                <span className="fw-bold me-2">{aiReport.reportType}</span>
                <span className="badge text-bg-success me-1">
                  Range: {aiReport.dateRange.startDate} → {aiReport.dateRange.endDate}
                </span>
                {aiReport.sources?.map((s) => (
                  <span key={s} className="badge text-bg-secondary me-1">{s}</span>
                ))}
              </div>
              <small className="text-muted">Model: {aiReport.model}</small>
            </div>
            <div className="eco-markdown small">
              <ReactMarkdown>{aiReport.reportMarkdown}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading || !report ? (
        <div className="eco-card p-4">
          <div className="eco-skeleton mb-2" style={{ width: '40%' }} />
          <div className="eco-skeleton" style={{ width: '75%' }} />
        </div>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <StatCard title="Filtered Incidents" value={report.kpis.totalIncidents} subtitle={`${report.kpis.openIncidents} open`} icon="bi-exclamation-triangle" />
            </div>
            <div className="col-6 col-md-3">
              <StatCard title="Patrols" value={report.kpis.totalPatrols} subtitle={`${report.kpis.completedPatrols} completed`} icon="bi-compass" />
            </div>
            <div className="col-6 col-md-3">
              <StatCard title="Avg Compliance" value={`${report.kpis.avgComplianceScore}%`} subtitle={`${report.kpis.totalInspections} inspections`} icon="bi-clipboard-check" />
            </div>
            <div className="col-6 col-md-3">
              <StatCard title="Avg Canopy" value={`${report.kpis.avgCanopyCover}%`} subtitle={`${report.kpis.totalAreaHectares.toLocaleString()} ha`} icon="bi-tree" />
            </div>
          </div>

          {/* 8 MongoDB-Grounded Charts */}
          <div className="row g-3">
            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">1. Incidents by Category</h6>
                <div style={{ height: 240 }}>
                  <Bar
                    data={{
                      labels: report.charts.incidentsByCategory.map((c) => c.label),
                      datasets: [{ label: 'Incidents', data: report.charts.incidentsByCategory.map((c) => c.count), backgroundColor: ECO_PALETTE.forestMid, borderRadius: 5 }]
                    }}
                    options={buildBarLineOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">2. Incident Severity Distribution</h6>
                <div style={{ height: 240 }}>
                  <Doughnut
                    data={{
                      labels: report.charts.incidentsBySeverity.map((s) => s.label),
                      datasets: [{ data: report.charts.incidentsBySeverity.map((s) => s.count), backgroundColor: [ECO_PALETTE.forestLight, ECO_PALETTE.amber, ECO_PALETTE.coral, ECO_PALETTE.crimson], borderWidth: 0 }]
                    }}
                    options={buildPieDoughnutOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">3. Monthly Incident Trends</h6>
                <div style={{ height: 240 }}>
                  <Line
                    data={{
                      labels: report.charts.monthlyIncidentTrends.map((m) => m.label),
                      datasets: [{ label: 'Incidents', data: report.charts.monthlyIncidentTrends.map((m) => m.count), borderColor: ECO_PALETTE.navyMid, backgroundColor: ECO_PALETTE.navyMid, tension: 0.25 }]
                    }}
                    options={buildBarLineOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">4. Wildlife Conservation Status</h6>
                <div style={{ height: 240 }}>
                  <Pie
                    data={{
                      labels: report.charts.wildlifeConservationStatus.map((w) => w.label),
                      datasets: [{ data: report.charts.wildlifeConservationStatus.map((w) => w.count), backgroundColor: ECO_SERIES_COLORS, borderWidth: 0 }]
                    }}
                    options={buildPieDoughnutOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">5. Forest Canopy Coverage (%)</h6>
                <div style={{ height: 240 }}>
                  <Bar
                    data={{
                      labels: report.charts.forestHealth.map((f) => f.name),
                      datasets: [{ label: 'Canopy Cover %', data: report.charts.forestHealth.map((f) => f.canopyCoverPercent), backgroundColor: ECO_PALETTE.forestDark, borderRadius: 5 }]
                    }}
                    options={buildBarLineOptions(theme, { horizontal: true })}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">6. Patrol Activity Status</h6>
                <div style={{ height: 240 }}>
                  <Doughnut
                    data={{
                      labels: report.charts.patrolsByStatus.map((p) => p.label),
                      datasets: [{ data: report.charts.patrolsByStatus.map((p) => p.count), backgroundColor: ECO_SERIES_COLORS, borderWidth: 0 }]
                    }}
                    options={buildPieDoughnutOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">7. Inspection Activity Status</h6>
                <div style={{ height: 240 }}>
                  <Bar
                    data={{
                      labels: report.charts.inspectionsByStatus.map((i) => i.label),
                      datasets: [{ label: 'Inspections', data: report.charts.inspectionsByStatus.map((i) => i.count), backgroundColor: ECO_PALETTE.navyDark, borderRadius: 5 }]
                    }}
                    options={buildBarLineOptions(theme)}
                  />
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-6">
              <div className="eco-card p-3">
                <h6 className="fw-bold mb-3">8. Fire Incident Trends (Monthly)</h6>
                <div style={{ height: 240 }}>
                  <Line
                    data={{
                      labels: report.charts.fireTrends.map((f) => f.label),
                      datasets: [{ label: 'Fire Alerts', data: report.charts.fireTrends.map((f) => f.count), borderColor: ECO_PALETTE.crimson, backgroundColor: ECO_PALETTE.crimson, tension: 0.25 }]
                    }}
                    options={buildBarLineOptions(theme)}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
