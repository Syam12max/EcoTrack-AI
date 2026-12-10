const createCrudRouter = require('../utils/crudFactory');
const Patrol = require('../models/Patrol');

module.exports = createCrudRouter(Patrol, {
  searchFields: ['patrolCode', 'sector', 'findings'],
  filterFields: ['status', 'forest', 'leadOfficer'],
  populate: [
    { path: 'forest', select: 'name code' },
    { path: 'leadOfficer', select: 'fullName badgeId rank' }
  ]
});
