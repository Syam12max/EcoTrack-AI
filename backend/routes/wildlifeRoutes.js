const createCrudRouter = require('../utils/crudFactory');
const Wildlife = require('../models/Wildlife');

module.exports = createCrudRouter(Wildlife, {
  searchFields: ['commonName', 'scientificName', 'notes'],
  filterFields: ['category', 'conservationStatus', 'habitatStatus', 'forest'],
  populate: { path: 'forest', select: 'name code region' }
});
