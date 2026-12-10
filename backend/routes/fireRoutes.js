const createCrudRouter = require('../utils/crudFactory');
const FireIncident = require('../models/FireIncident');
const Notification = require('../models/Notification');

module.exports = createCrudRouter(FireIncident, {
  searchFields: ['alertCode', 'sectorLocation', 'resourcesDeployed', 'notes'],
  filterFields: ['status', 'severity', 'forest', 'cause'],
  populate: [
    { path: 'forest', select: 'name code region' },
    { path: 'assignedOfficer', select: 'fullName badgeId rank' }
  ],
  afterCreate: async (fire) => {
    await Notification.create({
      title: `Fire Alert ${fire.alertCode} (${fire.severity})`,
      message: `Fire reported in ${fire.sectorLocation}. Status: ${fire.status}.`,
      type: 'Fire',
      priority: fire.severity === 'Extreme' || fire.severity === 'High' ? 'Critical' : 'High',
      targetRole: 'all',
      relatedLink: '/fire'
    });
  }
});
