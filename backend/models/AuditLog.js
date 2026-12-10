const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    actorName: {
      type: String,
      default: 'System'
    },
    actorEmail: {
      type: String,
      default: ''
    },
    actorRole: {
      type: String,
      default: 'system'
    },
    action: {
      type: String,
      enum: [
        'CREATE',
        'UPDATE',
        'DELETE',
        'UPLOAD',
        'IMPORT',
        'SETTINGS_UPDATE',
        'AI_ANALYSIS',
        'AI_REPORT',
        'AI_KEY_UPDATE',
        'AI_KEY_TEST_FAILED'
      ],
      required: true
    },
    resource: {
      type: String,
      required: true,
      trim: true
    },
    resourceId: {
      type: String,
      default: ''
    },
    summary: {
      type: String,
      required: true,
      trim: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
