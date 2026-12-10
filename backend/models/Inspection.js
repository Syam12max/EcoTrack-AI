const mongoose = require('mongoose');

const inspectionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Inspection title is required'],
      trim: true
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest',
      required: [true, 'Forest is required']
    },
    inspector: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Officer'
    },
    inspectionType: {
      type: String,
      enum: ['Ecological Health', 'Boundary & Fencing', 'Fire Readiness', 'Wildlife Corridor', 'Timber Audit'],
      default: 'Ecological Health'
    },
    inspectionDate: {
      type: Date,
      required: [true, 'Inspection date is required'],
      default: Date.now
    },
    complianceScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 85
    },
    status: {
      type: String,
      enum: ['Pending', 'In Review', 'Passed', 'Action Required'],
      default: 'Pending'
    },
    findings: {
      type: String,
      trim: true,
      default: ''
    },
    recommendations: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Inspection', inspectionSchema);
