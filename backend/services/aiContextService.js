const Forest = require('../models/Forest');
const Wildlife = require('../models/Wildlife');
const Incident = require('../models/Incident');
const FireIncident = require('../models/FireIncident');
const Patrol = require('../models/Patrol');
const Inspection = require('../models/Inspection');
const Officer = require('../models/Officer');
const GisFeature = require('../models/GisFeature');

function detectLanguage(text = '', preferred = 'auto') {
  if (preferred === 'te' || preferred === 'en') return preferred;
  return /[\u0C00-\u0C7F]/.test(text) ? 'te' : 'en';
}

function classifyTopics(question = '') {
  const q = question.toLowerCase();
  const topics = new Set();

  if (/(forest|reserve|canopy|tree|hectare|అడవి|అడవు|చెట్లు)/.test(q)) topics.add('forests');
  if (/(wildlife|species|animal|tiger|elephant|bird|conservation|వన్యప్రాణి|జంతు|పక్షి|సంరక్షణ)/.test(q)) topics.add('wildlife');
  if (/(incident|poach|logging|encroach|breach|threat|సమస్య|సంఘటన|వేట|నరికి)/.test(q)) topics.add('incidents');
  if (/(fire|wildfire|smoke|burn|flame|అగ్ని|మంట|దావానలం)/.test(q)) topics.add('fires');
  if (/(patrol|beat|route|guard|గస్తీ|పెట్రోల్)/.test(q)) topics.add('patrols');
  if (/(inspect|audit|compliance|score|తనిఖీ)/.test(q)) topics.add('inspections');
  if (/(officer|ranger|warden|staff|అధికారి|రేంజర్)/.test(q)) topics.add('officers');
  if (/(gis|map|coordinate|polygon|watchtower|sensor|మ్యాప్|జిఐఎస్)/.test(q)) topics.add('gis');
  if (/(report|summary|overview|status|నివేదిక|సారాంశం|మొత్తం|ప్రస్తుతం)/.test(q)) {
    topics.add('forests');
    topics.add('incidents');
    topics.add('fires');
    topics.add('wildlife');
    topics.add('patrols');
  }

  if (topics.size === 0) {
    topics.add('forests');
    topics.add('incidents');
    topics.add('fires');
    topics.add('wildlife');
  }
  return topics;
}

async function retrieveChatContext({ question, user }) {
  const topics = classifyTopics(question);
  const isStaff = ['admin', 'officer', 'ranger'].includes(user.role);
  const sources = [];
  const facts = {};

  if (topics.has('forests')) {
    const forests = await Forest.find()
      .select('name code region forestType areaHectares canopyCoverPercent status')
      .sort('name')
      .limit(20)
      .lean();
    facts.forests = { totalCount: forests.length, records: forests };
    sources.push('Forests');
  }

  if (topics.has('wildlife')) {
    const wildlife = await Wildlife.find()
      .populate('forest', 'name code')
      .select('commonName scientificName category forest estimatedPopulation conservationStatus habitatStatus lastObservedAt')
      .sort('-createdAt')
      .limit(25)
      .lean();
    facts.wildlife = { totalCount: wildlife.length, records: wildlife };
    sources.push('Wildlife');
  }

  if (topics.has('incidents')) {
    const incFilter = isStaff ? {} : { reportedBy: user._id };
    const [totalCount, openCount, records] = await Promise.all([
      Incident.countDocuments(incFilter),
      Incident.countDocuments({ ...incFilter, status: { $in: ['Reported', 'Investigating', 'In Progress'] } }),
      Incident.find(incFilter)
        .populate('forest', 'name code')
        .select('trackingCode title category severity status source forest locationText reportedAt')
        .sort('-createdAt')
        .limit(15)
        .lean()
    ]);
    facts.incidents = {
      scope: isStaff ? 'All Forest Incidents' : 'Only Your Submitted Citizen Reports',
      totalCount,
      openCount,
      records
    };
    sources.push('Incidents');
  }

  if (topics.has('fires') && isStaff) {
    const [totalCount, activeCount, records] = await Promise.all([
      FireIncident.countDocuments(),
      FireIncident.countDocuments({ status: { $in: ['Active', 'Monitoring'] } }),
      FireIncident.find()
        .populate('forest', 'name code')
        .select('alertCode forest sectorLocation severity status affectedHectares cause detectedAt')
        .sort('-createdAt')
        .limit(15)
        .lean()
    ]);
    facts.fireIncidents = { totalCount, activeCount, records };
    sources.push('FireIncidents');
  }

  if (topics.has('patrols') && isStaff) {
    const records = await Patrol.find()
      .populate('forest', 'name code')
      .populate('leadOfficer', 'fullName rank')
      .select('patrolCode forest leadOfficer sector scheduledDate teamSize distanceKm status findings')
      .sort('-scheduledDate')
      .limit(15)
      .lean();
    facts.patrols = { totalCount: await Patrol.countDocuments(), records };
    sources.push('Patrols');
  }

  if (topics.has('inspections') && isStaff) {
    const records = await Inspection.find()
      .populate('forest', 'name code')
      .select('title forest inspectionType inspectionDate complianceScore status findings recommendations')
      .sort('-inspectionDate')
      .limit(15)
      .lean();
    facts.inspections = { totalCount: await Inspection.countDocuments(), records };
    sources.push('Inspections');
  }

  if (topics.has('officers') && isStaff) {
    const records = await Officer.find()
      .populate('assignedForest', 'name code')
      .select('badgeId fullName rank assignedForest shift status')
      .sort('fullName')
      .limit(20)
      .lean();
    facts.officers = { totalCount: await Officer.countDocuments(), records };
    sources.push('Officers');
  }

  if (topics.has('gis')) {
    const records = await GisFeature.find()
      .populate('forest', 'name code')
      .select('name featureType geometryType forest latitude longitude status')
      .sort('-createdAt')
      .limit(20)
      .lean();
    facts.gisFeatures = { totalCount: await GisFeature.countDocuments(), records };
    sources.push('GISFeatures');
  }

  return {
    sources,
    facts,
    roleScope: isStaff ? 'staff_full_operational_readonly' : 'citizen_public_and_own_reports'
  };
}

async function retrieveDomainContext({ domain, targetId }) {
  if (domain === 'forest') {
    const forests = targetId
      ? await Forest.find({ _id: targetId }).lean()
      : await Forest.find().sort('name').lean();
    const forestIds = forests.map((f) => f._id);
    const [incidents, fires] = await Promise.all([
      Incident.find({ forest: { $in: forestIds } })
        .select('trackingCode title category severity status locationText reportedAt')
        .sort('-reportedAt')
        .limit(15)
        .lean(),
      FireIncident.find({ forest: { $in: forestIds } })
        .select('alertCode sectorLocation severity status affectedHectares detectedAt')
        .sort('-detectedAt')
        .limit(10)
        .lean()
    ]);
    return { domain: 'Forest Management', forests, relatedIncidents: incidents, relatedFires: fires };
  }

  if (domain === 'wildlife') {
    const wildlife = targetId
      ? await Wildlife.find({ _id: targetId }).populate('forest', 'name code region').lean()
      : await Wildlife.find().populate('forest', 'name code region').sort('-createdAt').lean();
    return { domain: 'Wildlife Management', totalTrackedSpecies: wildlife.length, species: wildlife };
  }

  if (domain === 'fire') {
    const fires = targetId
      ? await FireIncident.find({ _id: targetId }).populate('forest', 'name code region').lean()
      : await FireIncident.find().populate('forest', 'name code region').sort('-detectedAt').limit(20).lean();
    return { domain: 'Fire Management', totalAlerts: fires.length, fireIncidents: fires };
  }

  if (domain === 'patrol') {
    const [patrols, inspections] = await Promise.all([
      targetId
        ? Patrol.find({ _id: targetId }).populate('forest', 'name code').populate('leadOfficer', 'fullName rank').lean()
        : Patrol.find().populate('forest', 'name code').populate('leadOfficer', 'fullName rank').sort('-scheduledDate').limit(20).lean(),
      Inspection.find().populate('forest', 'name code').sort('-inspectionDate').limit(10).lean()
    ]);
    return { domain: 'Patrol & Inspection Operations', patrols, recentInspections: inspections };
  }

  return null;
}

async function retrieveReportContext({ reportType, startDate, endDate, forestId }) {
  const buildDateRange = (field) => {
    if (!startDate && !endDate) return null;
    const range = {};
    if (startDate) range.$gte = new Date(`${startDate}T00:00:00.000Z`);
    if (endDate) range.$lte = new Date(`${endDate}T23:59:59.999Z`);
    return { [field]: range };
  };

  const forestFilter = forestId && forestId !== 'all' ? { forest: forestId } : {};
  const singleForestFilter = forestId && forestId !== 'all' ? { _id: forestId } : {};

  const [forests, wildlife, incidents, fires, patrols, inspections] = await Promise.all([
    Forest.find(singleForestFilter).select('name code region forestType areaHectares canopyCoverPercent status').lean(),
    Wildlife.find(forestFilter).populate('forest', 'name code').select('commonName scientificName category estimatedPopulation conservationStatus habitatStatus').lean(),
    Incident.find({ ...forestFilter, ...(buildDateRange('reportedAt') || {}) })
      .populate('forest', 'name code')
      .select('trackingCode title category severity status source locationText reportedAt')
      .sort('-reportedAt')
      .limit(30)
      .lean(),
    FireIncident.find({ ...forestFilter, ...(buildDateRange('detectedAt') || {}) })
      .populate('forest', 'name code')
      .select('alertCode sectorLocation severity status affectedHectares cause detectedAt')
      .sort('-detectedAt')
      .limit(20)
      .lean(),
    Patrol.find({ ...forestFilter, ...(buildDateRange('scheduledDate') || {}) })
      .populate('forest', 'name code')
      .select('patrolCode sector scheduledDate teamSize distanceKm status findings')
      .sort('-scheduledDate')
      .limit(20)
      .lean(),
    Inspection.find({ ...forestFilter, ...(buildDateRange('inspectionDate') || {}) })
      .populate('forest', 'name code')
      .select('title inspectionType inspectionDate complianceScore status findings')
      .sort('-inspectionDate')
      .limit(20)
      .lean()
  ]);

  const sources = ['Forests', 'Wildlife', 'Incidents', 'FireIncidents', 'Patrols', 'Inspections'];

  return {
    reportType,
    dateRange: { startDate: startDate || 'All Time', endDate: endDate || 'Present' },
    sources,
    facts: {
      forestCount: forests.length,
      totalAreaHectares: forests.reduce((s, f) => s + (f.areaHectares || 0), 0),
      wildlifeCount: wildlife.length,
      incidentCount: incidents.length,
      openIncidents: incidents.filter((i) => ['Reported', 'Investigating', 'In Progress'].includes(i.status)).length,
      fireCount: fires.length,
      activeFires: fires.filter((f) => ['Active', 'Monitoring'].includes(f.status)).length,
      patrolCount: patrols.length,
      inspectionCount: inspections.length,
      forests,
      wildlife,
      incidents,
      fires,
      patrols,
      inspections
    }
  };
}

module.exports = {
  detectLanguage,
  retrieveChatContext,
  retrieveDomainContext,
  retrieveReportContext
};
