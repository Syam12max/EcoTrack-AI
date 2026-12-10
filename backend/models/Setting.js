const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true
    },
    organizationName: {
      type: String,
      trim: true,
      default: 'EcoTrack AI Forest Directorate'
    },
    divisionCode: {
      type: String,
      trim: true,
      default: 'ECO-DIV-01'
    },
    contactEmail: {
      type: String,
      trim: true,
      default: 'dispatch@ecotrack.org'
    },
    emergencyHotline: {
      type: String,
      trim: true,
      default: '+91-1800-326-8722'
    },
    minInspectionPassScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 75
    },
    patrolReminderHours: {
      type: Number,
      min: 1,
      max: 168,
      default: 24
    },
    fireAlertAutoEscalate: {
      type: Boolean,
      default: true
    },
    criticalIncidentAutoNotify: {
      type: Boolean,
      default: true
    },
    defaultMapCenter: {
      lat: { type: Number, default: 21.5 },
      lng: { type: Number, default: 79.0 },
      zoom: { type: Number, min: 2, max: 18, default: 5 }
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
