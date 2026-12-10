const createCrudRouter = require('../utils/crudFactory');
const Forest = require('../models/Forest');

module.exports = createCrudRouter(Forest, {
  searchFields: ['name', 'code', 'region', 'description'],
  filterFields: ['status', 'forestType', 'region'],
  beforeCreate: (payload, req) => ({ ...payload, createdBy: req.user._id })
});
