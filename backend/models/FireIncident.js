const mongoose = require('mongoose');

const fireIncidentSchema = new mongoose.Schema(
  {
    alertCode: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest',
      required: [true, 'Forest is required']
    },
    sectorLocation: {
      type: String,
      required: [true, 'Sector location is required'],
      trim: true
    },
    severity: {
      type: String,
      enum: ['Low', 'Moderate', 'High', 'Extreme'],
      default: 'Moderate'
    },
    status: {
      type: String,
      enum: ['Active', 'Contained', 'Extinguished', 'Monitoring'],
      default: 'Active'
    },
    affectedHectares: {
      type: Number,
      min: 0,
      default: 1
    },
    cause: {
      type: String,
      enum: ['Lightning', 'Human Negligence', 'Arson', 'Agricultural Burn', 'Unknown'],
      default: 'Unknown'
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Officer'
    },
    resourcesDeployed: {
      type: String,
      trim: true,
      default: ''
    },
    detectedAt: {
      type: Date,
      default: Date.now
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

fireIncidentSchema.pre('save', function (next) {
  if (!this.alertCode) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.alertCode = `FIRE-${new Date().getFullYear()}-${rand}`;
  }
  next();
});

module.exports = mongoose.model('FireIncident', fireIncidentSchema);
