const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true
    },
    category: {
      type: String,
      enum: ['SOP', 'Permit', 'Survey Report', 'Policy', 'Training Manual', 'Legal'],
      default: 'Survey Report'
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest'
    },
    version: {
      type: String,
      trim: true,
      default: '1.0'
    },
    fileUrl: {
      type: String,
      trim: true,
      default: ''
    },
    originalFileName: {
      type: String,
      trim: true,
      default: ''
    },
    storedFileName: {
      type: String,
      trim: true,
      default: ''
    },
    mimeType: {
      type: String,
      trim: true,
      default: ''
    },
    fileSize: {
      type: Number,
      default: 0
    },
    summary: {
      type: String,
      trim: true,
      default: ''
    },
    tags: {
      type: [String],
      default: []
    },
    status: {
      type: String,
      enum: ['Draft', 'Active', 'Archived'],
      default: 'Active'
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Document', documentSchema);
