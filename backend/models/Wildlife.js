const mongoose = require('mongoose');

const wildlifeSchema = new mongoose.Schema(
  {
    commonName: {
      type: String,
      required: [true, 'Common name is required'],
      trim: true
    },
    scientificName: {
      type: String,
      trim: true,
      default: ''
    },
    category: {
      type: String,
      enum: ['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Insect', 'Flora'],
      default: 'Mammal'
    },
    forest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Forest',
      required: [true, 'Forest assignment is required']
    },
    estimatedPopulation: {
      type: Number,
      required: [true, 'Estimated population is required'],
      min: [0, 'Population cannot be negative']
    },
    conservationStatus: {
      type: String,
      enum: ['Least Concern', 'Near Threatened', 'Vulnerable', 'Endangered', 'Critically Endangered'],
      default: 'Least Concern'
    },
    habitatStatus: {
      type: String,
      enum: ['Stable', 'Fragmented', 'At Risk', 'Recovering'],
      default: 'Stable'
    },
    lastObservedAt: {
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

module.exports = mongoose.model('Wildlife', wildlifeSchema);
