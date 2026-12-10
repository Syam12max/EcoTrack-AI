const mongoose = require('mongoose');

const forestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Forest name is required'],
      trim: true
    },
    code: {
      type: String,
      required: [true, 'Forest code is required'],
      unique: true,
      uppercase: true,
      trim: true
    },
    region: {
      type: String,
      required: [true, 'Region is required'],
      trim: true
    },
    forestType: {
      type: String,
      enum: ['Tropical', 'Temperate', 'Mangrove', 'Alpine', 'Dry Deciduous', 'Reserve'],
      default: 'Reserve'
    },
    areaHectares: {
      type: Number,
      required: [true, 'Area in hectares is required'],
      min: [1, 'Area must be positive']
    },
    canopyCoverPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 75
    },
    status: {
      type: String,
      enum: ['Healthy', 'Watch', 'Critical', 'Protected'],
      default: 'Healthy'
    },
    coordinates: {
      lat: { type: Number, default: 20.5937 },
      lng: { type: Number, default: 78.9629 }
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Forest', forestSchema);
