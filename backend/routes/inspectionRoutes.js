const createCrudRouter = require('../utils/crudFactory');
const Inspection = require('../models/Inspection');

module.exports = createCrudRouter(Inspection, {
  searchFields: ['title', 'findings', 'recommendations'],
  filterFields: ['status', 'inspectionType', 'forest'],
  populate: [
    { path: 'forest', select: 'name code' },
    { path: 'inspector', select: 'fullName badgeId rank' }
  ]
});
