const express = require('express');
const Forest = require('../models/Forest');
const Wildlife = require('../models/Wildlife');
const Incident = require('../models/Incident');
const Officer = require('../models/Officer');
const Patrol = require('../models/Patrol');
const Inspection = require('../models/Inspection');
const FireIncident = require('../models/FireIncident');
const Notification = require('../models/Notification');
const Document = require('../models/Document');
const GisFeature = require('../models/GisFeature');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/summary
router.get('/summary', protect, async (req, res, next) => {
  try {
    const [
      forestCount,
      wildlifeCount,
      incidentCount,
      openIncidentCount,
      officerCount,
      activePatrolCount,
      inspectionCount,
      activeFireCount,
      unreadNotificationCount,
      documentCount,
      gisCount,
      forests,
      incidentsByCategory,
      incidentsByStatus,
      wildlifeByStatus,
      patrolsByStatus,
      recentIncidents,
      activeFires
    ] = await Promise.all([
      Forest.countDocuments(),
      Wildlife.countDocuments(),
      Incident.countDocuments(),
      Incident.countDocuments({ status: { $in: ['Reported', 'Investigating', 'In Progress'] } }),
      Officer.countDocuments(),
      Patrol.countDocuments({ status: { $in: ['Scheduled', 'In Progress'] } }),
      Inspection.countDocuments(),
      FireIncident.countDocuments({ status: { $in: ['Active', 'Monitoring'] } }),
      Notification.countDocuments({ isRead: false }),
      Document.countDocuments(),
      GisFeature.countDocuments(),
      Forest.find().select('name areaHectares canopyCoverPercent status'),
      Incident.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
      Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Wildlife.aggregate([{ $group: { _id: '$conservationStatus', count: { $sum: 1 } } }]),
      Patrol.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Incident.find().sort('-createdAt').limit(5).populate('forest', 'name'),
      FireIncident.find({ status: { $in: ['Active', 'Monitoring', 'Contained'] } })
        .sort('-createdAt')
        .limit(5)
        .populate('forest', 'name')
    ]);

    const totalAreaHectares = forests.reduce((sum, f) => sum + (f.areaHectares || 0), 0);
    const avgCanopyCover = forests.length
      ? Math.round(forests.reduce((sum, f) => sum + (f.canopyCoverPercent || 0), 0) / forests.length)
      : 0;

    res.json({
      stats: {
        forestCount,
        wildlifeCount,
        incidentCount,
        openIncidentCount,
        officerCount,
        activePatrolCount,
        inspectionCount,
        activeFireCount,
        unreadNotificationCount,
        documentCount,
        gisCount,
        totalAreaHectares,
        avgCanopyCover
      },
      charts: {
        incidentsByCategory,
        incidentsByStatus,
        wildlifeByStatus,
        patrolsByStatus,
        forestHealth: forests
      },
      recentIncidents,
      activeFires
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
