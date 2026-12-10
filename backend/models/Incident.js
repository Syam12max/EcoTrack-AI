const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    trackingCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true
    },
    category: {
      type: String,
      enum: [
        'Illegal Logging',
        'Poaching',
        'Encroachment',
        'Pollution',
        'Wildlife Injury',
        'Illegal Mining',
        'Fence Breach',
        'Other'
      ],
      default: 'Other'
    },
    severity: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium'
    },
    status: {
      type: String,
      enum: ['Reported', 'Investigating', 'In Progress', 'Resolved', 'Closed'],
      default: 'Reported'
    },
    source: {
      type: String,
      enum: ['Officer', 'Citizen', 'Patrol', 'Sensor'],
      default: 'Officer'
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest'
    },
    locationText: {
      type: String,
      required: [true, 'Location description is required'],
      trim: true
    },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number }
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true
    },
    reporterName: {
      type: String,
      trim: true,
      default: 'Anonymous'
    },
    reporterContact: {
      type: String,
      trim: true,
      default: ''
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Officer'
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: ''
    },
    reportedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

incidentSchema.pre('save', function (next) {
  if (!this.trackingCode) {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    const suffix = Date.now().toString(36).slice(-2).toUpperCase();
    this.trackingCode = `ECO-${year}-${rand}${suffix}`;
  }
  next();
});

module.exports = mongoose.model('Incident', incidentSchema);
