const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { logAudit } = require('./auditLogger');

/**
 * Creates a standard REST CRUD router for a Mongoose model with search, filtering,
 * population, sorting, and role-based access control.
 */
function createCrudRouter(Model, options = {}) {
  const {
    searchFields = [],
    filterFields = [],
    populate = '',
    defaultSort = '-createdAt',
    readRoles = ['admin', 'officer', 'ranger', 'citizen'],
    writeRoles = ['admin', 'officer', 'ranger'],
    deleteRoles = ['admin', 'officer'],
    beforeCreate = null,
    afterCreate = null,
    afterUpdate = null
  } = options;

  const router = express.Router();

  // GET / - list with search, filters, and optional pagination
  router.get('/', protect, authorize(...readRoles), async (req, res, next) => {
    try {
      const query = {};
      const { search, limit = 100, page = 1 } = req.query;

      if (search && searchFields.length > 0) {
        const regex = new RegExp(search.trim(), 'i');
        query.$or = searchFields.map((field) => ({ [field]: regex }));
      }

      for (const field of filterFields) {
        if (req.query[field] !== undefined && req.query[field] !== '' && req.query[field] !== 'all') {
          query[field] = req.query[field];
        }
      }

      const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
      const safePage = Math.max(Number(page) || 1, 1);
      const skip = (safePage - 1) * safeLimit;

      const totalCount = await Model.countDocuments(query);
      let dbQuery = Model.find(query).sort(defaultSort).skip(skip).limit(safeLimit);
      if (populate) {
        dbQuery = dbQuery.populate(populate);
      }
      const items = await dbQuery;
      res.json({
        count: items.length,
        totalCount,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(totalCount / safeLimit)),
        data: items
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /:id - get single record
  router.get('/:id', protect, authorize(...readRoles), async (req, res, next) => {
    try {
      let dbQuery = Model.findById(req.params.id);
      if (populate) {
        dbQuery = dbQuery.populate(populate);
      }
      const item = await dbQuery;
      if (!item) {
        return res.status(404).json({ message: `${Model.modelName} record not found` });
      }
      res.json({ data: item });
    } catch (error) {
      next(error);
    }
  });

  // POST / - create record
  router.post('/', protect, authorize(...writeRoles), async (req, res, next) => {
    try {
      let payload = { ...req.body };
      if (beforeCreate) {
        payload = await beforeCreate(payload, req);
      }
      const created = await Model.create(payload);
      let result = created;
      if (populate) {
        result = await Model.findById(created._id).populate(populate);
      }
      if (afterCreate) {
        await afterCreate(result, req);
      }
      await logAudit({
        req,
        action: 'CREATE',
        resource: Model.modelName,
        resourceId: result._id,
        summary: `Created ${Model.modelName}: ${result.name || result.title || result.commonName || result.fullName || result.patrolCode || result.alertCode || result._id}`
      });
      res.status(201).json({ message: `${Model.modelName} created successfully`, data: result });
    } catch (error) {
      next(error);
    }
  });

  // PUT /:id - update record
  router.put('/:id', protect, authorize(...writeRoles), async (req, res, next) => {
    try {
      const updated = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
      });
      if (!updated) {
        return res.status(404).json({ message: `${Model.modelName} record not found` });
      }
      const result = populate ? await Model.findById(updated._id).populate(populate) : updated;
      if (afterUpdate) {
        await afterUpdate(result, req);
      }
      await logAudit({
        req,
        action: 'UPDATE',
        resource: Model.modelName,
        resourceId: result._id,
        summary: `Updated ${Model.modelName}: ${result.name || result.title || result.commonName || result.fullName || result.patrolCode || result.alertCode || result._id}`
      });
      res.json({ message: `${Model.modelName} updated successfully`, data: result });
    } catch (error) {
      next(error);
    }
  });

  // DELETE /:id - delete record
  router.delete('/:id', protect, authorize(...deleteRoles), async (req, res, next) => {
    try {
      const deleted = await Model.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: `${Model.modelName} record not found` });
      }
      await logAudit({
        req,
        action: 'DELETE',
        resource: Model.modelName,
        resourceId: deleted._id,
        summary: `Deleted ${Model.modelName}: ${deleted.name || deleted.title || deleted.commonName || deleted.fullName || deleted.patrolCode || deleted.alertCode || deleted._id}`
      });
      res.json({ message: `${Model.modelName} deleted successfully` });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createCrudRouter;
