const mongoose = require('mongoose');

const gisFeatureSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Feature name is required'],
      trim: true
    },
    featureType: {
      type: String,
      enum: [
        'Forest',
        'Wildlife',
        'Patrol',
        'Inspection',
        'Incident',
        'Other',
        'Watchtower',
        'Ranger Station',
        'Water Source',
        'Protected Zone',
        'Firebreak',
        'Wildlife Corridor',
        'Sensor'
      ],
      default: 'Watchtower'
    },
    geometryType: {
      type: String,
      enum: ['Point', 'Polygon', 'LineString'],
      default: 'Point'
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest'
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: -180,
      max: 180
    },
    radiusMeters: {
      type: Number,
      min: 0,
      default: 500
    },
    geojsonGeometry: {
      type: {
        type: String,
        enum: ['Point', 'Polygon', 'LineString']
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed
      }
    },
    status: {
      type: String,
      enum: ['Operational', 'Maintenance', 'Restricted', 'Alert'],
      default: 'Operational'
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    remarks: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('GisFeature', gisFeatureSchema);
