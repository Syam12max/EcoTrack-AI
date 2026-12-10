const mongoose = require('mongoose');

const patrolSchema = new mongoose.Schema(
  {
    patrolCode: {
      type: String,
      required: [true, 'Patrol code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest',
      required: [true, 'Forest is required']
    },
    leadOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Officer'
    },
    sector: {
      type: String,
      required: [true, 'Sector / Route is required'],
      trim: true
    },
    scheduledDate: {
      type: Date,
      required: [true, 'Scheduled date is required']
    },
    teamSize: {
      type: Number,
      min: 1,
      default: 4
    },
    distanceKm: {
      type: Number,
      min: 0,
      default: 0
    },
    status: {
      type: String,
      enum: ['Scheduled', 'In Progress', 'Completed', 'Cancelled'],
      default: 'Scheduled'
    },
    findings: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Patrol', patrolSchema);
