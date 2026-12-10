const mongoose = require('mongoose');

const officerSchema = new mongoose.Schema(
  {
    badgeId: {
      type: String,
      required: [true, 'Badge ID is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    fullName: {
      type: String,
      required: [true, 'Officer name is required'],
      trim: true
    },
    rank: {
      type: String,
      enum: ['Chief Conservator', 'Forest Range Officer', 'Deputy Ranger', 'Beat Guard', 'Wildlife Warden'],
      default: 'Forest Range Officer'
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    assignedForest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest'
    },
    shift: {
      type: String,
      enum: ['Morning', 'Afternoon', 'Night', 'Rotational'],
      default: 'Morning'
    },
    status: {
      type: String,
      enum: ['Active', 'On Patrol', 'On Leave', 'Inactive'],
      default: 'Active'
    },
    joinedDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Officer', officerSchema);
