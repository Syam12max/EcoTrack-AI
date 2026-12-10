const mongoose = require('mongoose');

const aiConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'gemini_default',
      unique: true
    },
    provider: {
      type: String,
      default: 'Google Gemini'
    },
    model: {
      type: String,
      trim: true,
      default: 'gemini-3.5-flash-lite'
    },
    encryptedKey: {
      type: String,
      default: '',
      select: false
    },
    iv: {
      type: String,
      default: '',
      select: false
    },
    authTag: {
      type: String,
      default: '',
      select: false
    },
    maskedKey: {
      type: String,
      default: ''
    },
    connectionStatus: {
      type: String,
      enum: ['Connected', 'Invalid', 'Not Configured'],
      default: 'Not Configured'
    },
    lastTestedAt: {
      type: Date,
      default: null
    },
    lastError: {
      type: String,
      default: ''
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    updatedByName: {
      type: String,
      default: ''
    },
    updatedByEmail: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AiConfig', aiConfigSchema);
