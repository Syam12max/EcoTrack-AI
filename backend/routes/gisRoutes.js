const express = require('express');
const createCrudRouter = require('../utils/crudFactory');
const GisFeature = require('../models/GisFeature');
const Forest = require('../models/Forest');
const Wildlife = require('../models/Wildlife');
const Incident = require('../models/Incident');
const { protect, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// GET /api/gis/markers/all - Combined markers for Forest, Wildlife, Incidents, and GIS features
router.get('/markers/all', protect, async (req, res, next) => {
  try {
    const [gisFeatures, forests, wildlife, incidents] = await Promise.all([
      GisFeature.find().populate('forest', 'name code region').sort('-createdAt'),
      Forest.find().select('name code region forestType areaHectares canopyCoverPercent status coordinates'),
      Wildlife.find().populate('forest', 'name code coordinates').limit(100),
      Incident.find().populate('forest', 'name code coordinates').sort('-createdAt').limit(100)
    ]);

    res.json({
      gisFeatures,
      forests,
      wildlife,
      incidents
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/gis/export/geojson - Export all GIS features as RFC 7946 GeoJSON FeatureCollection
router.get('/export/geojson', protect, async (req, res, next) => {
  try {
    const features = await GisFeature.find().populate('forest', 'name code');
    const geojson = {
      type: 'FeatureCollection',
      generatedAt: new Date().toISOString(),
      features: features.map((f) => {
        const hasFullGeometry =
          f.geojsonGeometry && f.geojsonGeometry.type && Array.isArray(f.geojsonGeometry.coordinates);
        return {
          type: 'Feature',
          id: String(f._id),
          properties: {
            name: f.name,
            featureType: f.featureType,
            geometryType: f.geometryType,
            status: f.status,
            radiusMeters: f.radiusMeters,
            forest: f.forest?.name || null,
            description: f.description
          },
          geometry: hasFullGeometry
            ? {
                type: f.geojsonGeometry.type,
                coordinates: f.geojsonGeometry.coordinates
              }
            : {
                type: 'Point',
                coordinates: [f.longitude, f.latitude]
              }
        };
      })
    };

    res.setHeader('Content-Type', 'application/geo+json');
    res.setHeader('Content-Disposition', 'attachment; filename="ecotrack_gis_features.geojson"');
    res.send(JSON.stringify(geojson, null, 2));
  } catch (error) {
    next(error);
  }
});

function extractLatLngFromGeometry(geometry) {
  if (!geometry || !geometry.type || !geometry.coordinates) return null;
  if (geometry.type === 'Point' && Array.isArray(geometry.coordinates) && geometry.coordinates.length >= 2) {
    return { longitude: Number(geometry.coordinates[0]), latitude: Number(geometry.coordinates[1]) };
  }
  if (geometry.type === 'LineString' && Array.isArray(geometry.coordinates) && geometry.coordinates.length > 0) {
    const pts = geometry.coordinates;
    const avgLng = pts.reduce((s, p) => s + Number(p[0]), 0) / pts.length;
    const avgLat = pts.reduce((s, p) => s + Number(p[1]), 0) / pts.length;
    return { longitude: Number(avgLng.toFixed(6)), latitude: Number(avgLat.toFixed(6)) };
  }
  if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates) && Array.isArray(geometry.coordinates[0])) {
    const ring = geometry.coordinates[0];
    if (ring.length === 0) return null;
    const avgLng = ring.reduce((s, p) => s + Number(p[0]), 0) / ring.length;
    const avgLat = ring.reduce((s, p) => s + Number(p[1]), 0) / ring.length;
    return { longitude: Number(avgLng.toFixed(6)), latitude: Number(avgLat.toFixed(6)) };
  }
  return null;
}

const VALID_FEATURE_TYPES = [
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
];
const VALID_STATUSES = ['Operational', 'Maintenance', 'Restricted', 'Alert'];

// POST /api/gis/import/geojson - Import GeoJSON FeatureCollection or Feature into MongoDB
router.post('/import/geojson', protect, authorize('admin', 'officer', 'ranger'), async (req, res, next) => {
  try {
    const payload = req.body;
    let rawFeatures = [];
    if (payload?.type === 'FeatureCollection' && Array.isArray(payload.features)) {
      rawFeatures = payload.features;
    } else if (payload?.type === 'Feature') {
      rawFeatures = [payload];
    } else {
      return res.status(400).json({ message: 'Invalid GeoJSON: expected FeatureCollection or Feature' });
    }

    const docsToInsert = [];
    for (let i = 0; i < rawFeatures.length; i++) {
      const feat = rawFeatures[i];
      const centroid = extractLatLngFromGeometry(feat.geometry);
      if (!centroid || Number.isNaN(centroid.latitude) || Number.isNaN(centroid.longitude)) {
        continue;
      }
      const props = feat.properties || {};
      const geomType = ['Point', 'Polygon', 'LineString'].includes(feat.geometry.type)
        ? feat.geometry.type
        : 'Point';

      docsToInsert.push({
        name: props.name || `Imported ${geomType} #${i + 1}`,
        featureType: VALID_FEATURE_TYPES.includes(props.featureType) ? props.featureType : 'Protected Zone',
        geometryType: geomType,
        latitude: centroid.latitude,
        longitude: centroid.longitude,
        radiusMeters: Number(props.radiusMeters) >= 0 ? Number(props.radiusMeters) : 500,
        status: VALID_STATUSES.includes(props.status) ? props.status : 'Operational',
        description: props.description || 'Imported from GeoJSON',
        geojsonGeometry: {
          type: geomType,
          coordinates: feat.geometry.coordinates
        }
      });
    }

    if (docsToInsert.length === 0) {
      return res.status(400).json({ message: 'No valid Point, LineString, or Polygon features found in GeoJSON' });
    }

    const inserted = await GisFeature.insertMany(docsToInsert);
    await logAudit({
      req,
      action: 'IMPORT',
      resource: 'GisFeature',
      summary: `Imported ${inserted.length} GeoJSON feature(s)`
    });

    res.status(201).json({
      message: `Imported ${inserted.length} GeoJSON feature(s)`,
      importedCount: inserted.length,
      data: inserted
    });
  } catch (error) {
    next(error);
  }
});

// Standard CRUD routes
router.use(
  '/',
  createCrudRouter(GisFeature, {
    searchFields: ['name', 'description', 'remarks'],
    filterFields: ['featureType', 'geometryType', 'status', 'forest'],
    populate: { path: 'forest', select: 'name code region' },
    beforeCreate: async (payload) => {
      if (payload.name && payload.latitude != null && payload.longitude != null) {
        const dup = await GisFeature.findOne({
          name: new RegExp(`^${String(payload.name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude)
        });
        if (dup) {
          const err = new Error('A GIS location with this exact name and coordinates already exists.');
          err.statusCode = 409;
          throw err;
        }
      }
      return payload;
    }
  })
);

module.exports = router;
