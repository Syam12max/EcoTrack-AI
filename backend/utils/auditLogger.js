const AuditLog = require('../models/AuditLog');

async function logAudit({ req, action, resource, resourceId = '', summary }) {
  try {
    await AuditLog.create({
      actor: req?.user?._id,
      actorName: req?.user?.name || 'System',
      actorEmail: req?.user?.email || '',
      actorRole: req?.user?.role || 'system',
      action,
      resource,
      resourceId: resourceId ? String(resourceId) : '',
      summary
    });
  } catch (err) {
    console.error('AuditLog write warning:', err.message);
  }
}

module.exports = { logAudit };
