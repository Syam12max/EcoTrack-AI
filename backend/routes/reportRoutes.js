const express = require('express');
const Forest = require('../models/Forest');
const Incident = require('../models/Incident');
const FireIncident = require('../models/FireIncident');
const Patrol = require('../models/Patrol');
const Inspection = require('../models/Inspection');
const Wildlife = require('../models/Wildlife');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/reports/summary?startDate=&endDate=&forest=&category=&severity=
router.get('/summary', protect, authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const { startDate, endDate, forest, category, severity } = req.query;

    const buildDateRange = (field) => {
      if (!startDate && !endDate) return null;
      const range = {};
      if (startDate) range.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) range.$lte = new Date(`${endDate}T23:59:59.999Z`);
      return { [field]: range };
    };

    const incidentQuery = {};
    const fireQuery = {};
    const patrolQuery = {};
    const inspectionQuery = {};
    const forestQuery = {};
    const wildlifeQuery = {};

    if (forest && forest !== 'all') {
      incidentQuery.forest = forest;
      fireQuery.forest = forest;
      patrolQuery.forest = forest;
      inspectionQuery.forest = forest;
      wildlifeQuery.forest = forest;
      forestQuery._id = forest;
    }

    if (category && category !== 'all') incidentQuery.category = category;
    if (severity && severity !== 'all') incidentQuery.severity = severity;

    const incDate = buildDateRange('reportedAt');
    if (incDate) Object.assign(incidentQuery, incDate);

    const fireDate = buildDateRange('detectedAt');
    if (fireDate) Object.assign(fireQuery, fireDate);

    const patrolDate = buildDateRange('scheduledDate');
    if (patrolDate) Object.assign(patrolQuery, patrolDate);

    const inspDate = buildDateRange('inspectionDate');
    if (inspDate) Object.assign(inspectionQuery, inspDate);

    const [forests, incidents, fires, patrols, inspections, wildlife] = await Promise.all([
      Forest.find(forestQuery).sort('name'),
      Incident.find(incidentQuery).populate('forest', 'name code').populate('assignedOfficer', 'fullName').sort('-reportedAt'),
      FireIncident.find(fireQuery).populate('forest', 'name code').sort('-detectedAt'),
      Patrol.find(patrolQuery).populate('forest', 'name code').populate('leadOfficer', 'fullName').sort('-scheduledDate'),
      Inspection.find(inspectionQuery).populate('forest', 'name code').populate('inspector', 'fullName').sort('-inspectionDate'),
      Wildlife.find(wildlifeQuery).populate('forest', 'name code')
    ]);

    const groupCount = (arr, keyFn) => {
      const map = new Map();
      arr.forEach((item) => {
        const k = keyFn(item) || 'Unknown';
        map.set(k, (map.get(k) || 0) + 1);
      });
      return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
    };

    const groupMonthly = (arr, dateField) => {
      const map = new Map();
      arr.forEach((item) => {
        const dt = item[dateField] ? new Date(item[dateField]) : item.createdAt ? new Date(item.createdAt) : null;
        if (!dt || Number.isNaN(dt.getTime())) return;
        const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
        map.set(ym, (map.get(ym) || 0) + 1);
      });
      return Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([label, count]) => ({ label, count }));
    };

    const avgCanopyCover = forests.length
      ? Math.round(forests.reduce((s, f) => s + (f.canopyCoverPercent || 0), 0) / forests.length)
      : 0;
    const totalAreaHectares = forests.reduce((s, f) => s + (f.areaHectares || 0), 0);
    const avgComplianceScore = inspections.length
      ? Math.round(inspections.reduce((s, i) => s + (i.complianceScore || 0), 0) / inspections.length)
      : 0;

    res.json({
      filters: {
        startDate: startDate || '',
        endDate: endDate || '',
        forest: forest || 'all',
        category: category || 'all',
        severity: severity || 'all'
      },
      kpis: {
        forestCount: forests.length,
        totalAreaHectares,
        avgCanopyCover,
        totalIncidents: incidents.length,
        openIncidents: incidents.filter((i) => ['Reported', 'Investigating', 'In Progress'].includes(i.status)).length,
        totalFires: fires.length,
        activeFires: fires.filter((f) => ['Active', 'Monitoring'].includes(f.status)).length,
        totalPatrols: patrols.length,
        completedPatrols: patrols.filter((p) => p.status === 'Completed').length,
        totalInspections: inspections.length,
        avgComplianceScore,
        wildlifeSpeciesCount: wildlife.length
      },
      charts: {
        incidentsByCategory: groupCount(incidents, (i) => i.category),
        incidentsBySeverity: groupCount(incidents, (i) => i.severity),
        incidentsByStatus: groupCount(incidents, (i) => i.status),
        monthlyIncidentTrends: groupMonthly(incidents, 'reportedAt'),
        wildlifeConservationStatus: groupCount(wildlife, (w) => w.conservationStatus),
        patrolsByStatus: groupCount(patrols, (p) => p.status),
        inspectionsByStatus: groupCount(inspections, (i) => i.status),
        firesBySeverity: groupCount(fires, (f) => f.severity),
        fireTrends: groupMonthly(fires, 'detectedAt'),
        forestHealth: forests.map((f) => ({
          name: f.name,
          code: f.code,
          canopyCoverPercent: f.canopyCoverPercent,
          areaHectares: f.areaHectares,
          status: f.status
        }))
      },
      tables: {
        forests,
        incidents,
        fires,
        patrols,
        inspections
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
