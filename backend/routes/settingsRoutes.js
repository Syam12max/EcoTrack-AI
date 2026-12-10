const express = require('express');
const Setting = require('../models/Setting');
const AuditLog = require('../models/AuditLog');
const { protect, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// GET /api/settings - Retrieve organization settings (auto-creates default if missing)
router.get('/', protect, async (req, res, next) => {
  try {
    let settings = await Setting.findOne({ key: 'default' }).populate('updatedBy', 'name email');
    if (!settings) {
      settings = await Setting.create({ key: 'default' });
    }
    res.json({ data: settings });
  } catch (error) {
    next(error);
  }
});

// PUT /api/settings - Update organization settings in MongoDB
router.put('/', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const allowed = {
      ...(req.body.organizationName !== undefined && { organizationName: req.body.organizationName }),
      ...(req.body.divisionCode !== undefined && { divisionCode: req.body.divisionCode }),
      ...(req.body.contactEmail !== undefined && { contactEmail: req.body.contactEmail }),
      ...(req.body.emergencyHotline !== undefined && { emergencyHotline: req.body.emergencyHotline }),
      ...(req.body.minInspectionPassScore !== undefined && {
        minInspectionPassScore: Number(req.body.minInspectionPassScore)
      }),
      ...(req.body.patrolReminderHours !== undefined && {
        patrolReminderHours: Number(req.body.patrolReminderHours)
      }),
      ...(req.body.fireAlertAutoEscalate !== undefined && {
        fireAlertAutoEscalate: Boolean(req.body.fireAlertAutoEscalate)
      }),
      ...(req.body.criticalIncidentAutoNotify !== undefined && {
        criticalIncidentAutoNotify: Boolean(req.body.criticalIncidentAutoNotify)
      }),
      ...(req.body.defaultMapCenter !== undefined && { defaultMapCenter: req.body.defaultMapCenter }),
      updatedBy: req.user._id
    };

    const settings = await Setting.findOneAndUpdate(
      { key: 'default' },
      { $set: allowed },
      { new: true, upsert: true, runValidators: true }
    ).populate('updatedBy', 'name email');

    await logAudit({
      req,
      action: 'SETTINGS_UPDATE',
      resource: 'Setting',
      resourceId: settings._id,
      summary: `Updated organization settings (${settings.organizationName})`
    });

    res.json({ message: 'Organization settings saved to MongoDB', data: settings });
  } catch (error) {
    next(error);
  }
});

// GET /api/settings/audit-logs - List audit logs with search & filtering
router.get('/audit-logs', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const query = {};
    const { search, action, resource, limit = 100 } = req.query;
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ summary: regex }, { actorName: regex }, { actorEmail: regex }, { resource: regex }];
    }
    if (action && action !== 'all') query.action = action;
    if (resource && resource !== 'all') query.resource = resource;

    const logs = await AuditLog.find(query)
      .sort('-createdAt')
      .limit(Math.min(Number(limit) || 100, 300));

    res.json({ count: logs.length, data: logs });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
