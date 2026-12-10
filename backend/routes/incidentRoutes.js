const express = require('express');
const Incident = require('../models/Incident');
const Notification = require('../models/Notification');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// Public / Citizen report submission
router.post('/citizen', optionalAuth, async (req, res, next) => {
  try {
    const { title, category, severity, forest, locationText, description, reporterName, reporterContact, coordinates } =
      req.body;
    if (!title || !locationText || !description) {
      return res.status(400).json({ message: 'Title, location, and description are required' });
    }
    const incident = await Incident.create({
      title,
      category: category || 'Other',
      severity: severity || 'Medium',
      source: 'Citizen',
      forest: forest || undefined,
      locationText,
      coordinates,
      description,
      reporterName: reporterName || (req.user ? req.user.name : 'Citizen Reporter'),
      reporterContact: reporterContact || (req.user ? req.user.email : ''),
      reportedBy: req.user ? req.user._id : undefined
    });

    await Notification.create({
      title: `New Citizen Report: ${incident.trackingCode}`,
      message: `${incident.title} reported at ${incident.locationText} (${incident.severity} severity).`,
      type: 'Incident',
      priority: incident.severity === 'Critical' ? 'Critical' : 'High',
      targetRole: 'officer',
      relatedLink: '/incidents'
    });

    const populated = await Incident.findById(incident._id).populate('forest', 'name code');
    res.status(201).json({
      message: 'Citizen incident report submitted successfully',
      trackingCode: populated.trackingCode,
      data: populated
    });
  } catch (error) {
    next(error);
  }
});

// Public tracking lookup by trackingCode
router.get('/track/:trackingCode', async (req, res, next) => {
  try {
    const code = req.params.trackingCode.trim().toUpperCase();
    const incident = await Incident.findOne({ trackingCode: code })
      .populate('forest', 'name region')
      .populate('assignedOfficer', 'fullName rank');
    if (!incident) {
      return res.status(404).json({ message: `No report found with tracking code ${code}` });
    }
    res.json({ data: incident });
  } catch (error) {
    next(error);
  }
});

// Logged-in user's own citizen reports
router.get('/my-reports', protect, async (req, res, next) => {
  try {
    const reports = await Incident.find({ reportedBy: req.user._id })
      .sort('-createdAt')
      .populate('forest', 'name region')
      .populate('assignedOfficer', 'fullName rank');
    res.json({ count: reports.length, data: reports });
  } catch (error) {
    next(error);
  }
});

// List all incidents (staff)
router.get('/', protect, authorize('admin', 'officer', 'ranger', 'citizen'), async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'citizen') {
      query.reportedBy = req.user._id;
    }
    const { search, status, severity, category, source } = req.query;
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: regex }, { trackingCode: regex }, { locationText: regex }, { reporterName: regex }];
    }
    if (status && status !== 'all') query.status = status;
    if (severity && severity !== 'all') query.severity = severity;
    if (category && category !== 'all') query.category = category;
    if (source && source !== 'all') query.source = source;

    const incidents = await Incident.find(query)
      .sort('-createdAt')
      .populate('forest', 'name code')
      .populate('assignedOfficer', 'fullName badgeId rank');
    res.json({ count: incidents.length, data: incidents });
  } catch (error) {
    next(error);
  }
});

// Create incident (staff)
router.post('/', protect, authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const payload = { ...req.body, reportedBy: req.user._id };
    if (!payload.forest) delete payload.forest;
    if (!payload.assignedOfficer) delete payload.assignedOfficer;
    const created = await Incident.create(payload);

    if (created.severity === 'High' || created.severity === 'Critical') {
      await Notification.create({
        title: `${created.severity} Incident: ${created.title}`,
        message: `Tracking ${created.trackingCode} at ${created.locationText}.`,
        type: 'Incident',
        priority: created.severity === 'Critical' ? 'Critical' : 'High',
        targetRole: 'all',
        relatedLink: '/incidents'
      });
    }

    const populated = await Incident.findById(created._id)
      .populate('forest', 'name code')
      .populate('assignedOfficer', 'fullName badgeId rank');
    await logAudit({
      req,
      action: 'CREATE',
      resource: 'Incident',
      resourceId: created._id,
      summary: `Logged incident ${created.trackingCode}: ${created.title}`
    });
    res.status(201).json({ message: 'Incident created successfully', data: populated });
  } catch (error) {
    next(error);
  }
});

// Update incident
router.put('/:id', protect, authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (payload.forest === '') payload.forest = null;
    if (payload.assignedOfficer === '') payload.assignedOfficer = null;
    const updated = await Incident.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    })
      .populate('forest', 'name code')
      .populate('assignedOfficer', 'fullName badgeId rank');
    if (!updated) {
      return res.status(404).json({ message: 'Incident not found' });
    }
    await logAudit({
      req,
      action: 'UPDATE',
      resource: 'Incident',
      resourceId: updated._id,
      summary: `Updated incident ${updated.trackingCode} (${updated.status})`
    });
    res.json({ message: 'Incident updated successfully', data: updated });
  } catch (error) {
    next(error);
  }
});

// Delete incident
router.delete('/:id', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const deleted = await Incident.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Incident not found' });
    }
    await logAudit({
      req,
      action: 'DELETE',
      resource: 'Incident',
      resourceId: deleted._id,
      summary: `Deleted incident ${deleted.trackingCode || deleted._id}`
    });
    res.json({ message: 'Incident deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
