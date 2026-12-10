const createCrudRouter = require('../utils/crudFactory');
const Officer = require('../models/Officer');

module.exports = createCrudRouter(Officer, {
  searchFields: ['badgeId', 'fullName', 'email', 'phone'],
  filterFields: ['rank', 'status', 'shift', 'assignedForest'],
  populate: { path: 'assignedForest', select: 'name code' },
  readRoles: ['admin', 'officer', 'ranger'],
  writeRoles: ['admin', 'officer'],
  deleteRoles: ['admin']
});
