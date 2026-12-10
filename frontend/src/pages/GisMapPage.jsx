import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import PageHeader from '../components/PageHeader';

function makeBadgeIcon(color, symbol) {
  return L.divIcon({
    className: 'eco-leaflet-pin',
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);font-size:12px;font-weight:700;">${symbol}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14]
  });
}

const FEATURE_TYPES = [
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
const STATUS_OPTIONS = ['Operational', 'Maintenance', 'Restricted', 'Alert'];

const EMPTY_FORM = {
  name: '',
  featureType: 'Forest',
  geometryType: 'Point',
  forest: '',
  latitude: 21.5,
  longitude: 79.0,
  radiusMeters: 500,
  status: 'Operational',
  description: '',
  remarks: '',
  geojsonGeometry: null
};

function isValidLatLng(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    lat !== '' &&
    lng !== '' &&
    !Number.isNaN(nLat) &&
    !Number.isNaN(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
}

export default function GisMapPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('admin', 'officer', 'ranger');
  const canDelete = hasRole('admin', 'officer');

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    gis: L.layerGroup(),
    forests: L.layerGroup(),
    wildlife: L.layerGroup(),
    incidents: L.layerGroup(),
    drawPreview: L.layerGroup(),
    tempPin: L.layerGroup()
  });

  const [features, setFeatures] = useState([]);
  const [markersData, setMarkersData] = useState({ forests: [], wildlife: [], incidents: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [visibleLayers, setVisibleLayers] = useState({
    gis: true,
    forests: true,
    wildlife: true,
    incidents: true
  });

  // Drawing mode: 'pan' | 'Point' | 'Polygon' | 'LineString'
  const [drawMode, setDrawMode] = useState('pan');
  const [draftPoints, setDraftPoints] = useState([]);

  // Quick manual/GPS preview coordinates
  const [quickLat, setQuickLat] = useState('21.5');
  const [quickLng, setQuickLng] = useState('79.0');
  const [gpsLoading, setGpsLoading] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);

  const setBanner = (type, text) => setNotice({ type, text });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (typeFilter !== 'all') params.set('featureType', typeFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const [gisRes, markersRes] = await Promise.all([
        api.get(`/gis?${params.toString()}`),
        api.get('/gis/markers/all')
      ]);
      setFeatures(gisRes.data.data || []);
      setMarkersData({
        forests: markersRes.data.forests || [],
        wildlife: markersRes.data.wildlife || [],
        incidents: markersRes.data.incidents || []
      });
    } catch (err) {
      setBanner('danger', err.response?.data?.message || 'Failed to load GIS data');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.5, 79.0],
      zoom: 5
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    Object.values(layersRef.current).forEach((grp) => grp.addTo(map));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const showTempPreviewMarker = useCallback((lat, lng, label = 'Selected Location', zoomTo = false) => {
    const grp = layersRef.current.tempPin;
    grp.clearLayers();
    if (!isValidLatLng(lat, lng)) return;
    const nLat = Number(lat);
    const nLng = Number(lng);
    L.marker([nLat, nLng], { icon: makeBadgeIcon('#0f2438', '+') })
      .bindPopup(`<strong>${label}</strong><br/>Lat: ${nLat}, Lng: ${nLng}`)
      .addTo(grp)
      .openPopup();
    if (zoomTo && mapRef.current) {
      mapRef.current.setView([nLat, nLng], Math.max(mapRef.current.getZoom(), 9));
    }
  }, []);

  // Handle map clicks during drawing mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onMapClick = (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));

      if (drawMode === 'Point') {
        setQuickLat(String(lat));
        setQuickLng(String(lng));
        showTempPreviewMarker(lat, lng, 'New Point Placement', false);
        setEditingItem(null);
        setForm({
          ...EMPTY_FORM,
          geometryType: 'Point',
          latitude: lat,
          longitude: lng,
          geojsonGeometry: { type: 'Point', coordinates: [lng, lat] }
        });
        setFormError('');
        setDrawMode('pan');
        setShowModal(true);
      } else if (drawMode === 'Polygon' || drawMode === 'LineString') {
        setDraftPoints((prev) => [...prev, [lat, lng]]);
      }
    };

    map.on('click', onMapClick);
    return () => {
      map.off('click', onMapClick);
    };
  }, [drawMode, showTempPreviewMarker]);

  // Update preview marker whenever valid coordinates are typed in modal or quick coordinate bar
  useEffect(() => {
    if (showModal && form.geometryType === 'Point' && isValidLatLng(form.latitude, form.longitude)) {
      showTempPreviewMarker(form.latitude, form.longitude, form.name || 'Preview Coordinate', false);
    }
  }, [showModal, form.latitude, form.longitude, form.geometryType, form.name, showTempPreviewMarker]);

  // Render live Polygon/LineString drawing preview
  useEffect(() => {
    const grp = layersRef.current.drawPreview;
    grp.clearLayers();
    if (draftPoints.length === 0) return;

    draftPoints.forEach((pt, idx) => {
      L.circleMarker(pt, { radius: 5, color: '#1b4332', fillColor: '#52b788', fillOpacity: 1 })
        .bindTooltip(`Pt ${idx + 1}`)
        .addTo(grp);
    });

    if (drawMode === 'Polygon' && draftPoints.length >= 2) {
      L.polygon(draftPoints, { color: '#2d6a4f', dashArray: '5,5', fillOpacity: 0.25 }).addTo(grp);
    } else if (drawMode === 'LineString' && draftPoints.length >= 2) {
      L.polyline(draftPoints, { color: '#b45309', weight: 4, dashArray: '6,4' }).addTo(grp);
    }
  }, [draftPoints, drawMode]);

  // Render MongoDB markers & geometries onto Leaflet layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const { gis, forests, wildlife, incidents } = layersRef.current;

    gis.clearLayers();
    forests.clearLayers();
    wildlife.clearLayers();
    incidents.clearLayers();

    if (visibleLayers.forests) {
      markersData.forests.forEach((f) => {
        if (!f.coordinates?.lat || !f.coordinates?.lng) return;
        L.marker([f.coordinates.lat, f.coordinates.lng], { icon: makeBadgeIcon('#1b4332', 'F') })
          .bindPopup(
            `<strong>Forest: ${f.name} (${f.code})</strong><br/>Region: ${f.region}<br/>Area: ${f.areaHectares?.toLocaleString()} ha<br/>Canopy: ${f.canopyCoverPercent}% · Status: ${f.status}`
          )
          .addTo(forests);
      });
    }

    if (visibleLayers.wildlife) {
      markersData.wildlife.forEach((w, idx) => {
        const coords = w.forest?.coordinates;
        if (!coords?.lat || !coords?.lng) return;
        const offsetLat = coords.lat + ((idx % 5) - 2) * 0.08;
        const offsetLng = coords.lng + (((idx * 2) % 5) - 2) * 0.08;
        L.marker([offsetLat, offsetLng], { icon: makeBadgeIcon('#0284c7', 'W') })
          .bindPopup(
            `<strong>Wildlife: ${w.commonName}</strong><br/><em>${w.scientificName || ''}</em><br/>Forest: ${w.forest?.name || '—'}<br/>Pop: ${w.estimatedPopulation} · ${w.conservationStatus}`
          )
          .addTo(wildlife);
      });
    }

    if (visibleLayers.incidents) {
      markersData.incidents.forEach((inc, idx) => {
        const lat =
          inc.coordinates?.lat ??
          (inc.forest?.coordinates?.lat ? inc.forest.coordinates.lat + 0.05 * ((idx % 4) + 1) : null);
        const lng =
          inc.coordinates?.lng ??
          (inc.forest?.coordinates?.lng ? inc.forest.coordinates.lng - 0.05 * ((idx % 4) + 1) : null);
        if (lat == null || lng == null) return;
        L.marker([lat, lng], { icon: makeBadgeIcon('#b91c1c', '!') })
          .bindPopup(
            `<strong>Incident ${inc.trackingCode}</strong><br/>${inc.title}<br/>Category: ${inc.category} · Severity: ${inc.severity}<br/>Status: ${inc.status}`
          )
          .addTo(incidents);
      });
    }

    if (visibleLayers.gis) {
      features.forEach((feat) => {
        const color = feat.status === 'Alert' ? '#b91c1c' : feat.status === 'Restricted' ? '#b45309' : '#2d6a4f';
        const popupHtml = `<strong>${feat.name}</strong><br/>Type: ${feat.featureType} (${feat.geometryType})<br/>Status: ${feat.status}<br/>${feat.description || ''}${feat.remarks ? `<br/><em>Remarks: ${feat.remarks}</em>` : ''}`;

        if (feat.geojsonGeometry?.type === 'Polygon' && Array.isArray(feat.geojsonGeometry.coordinates?.[0])) {
          const latlngs = feat.geojsonGeometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
          L.polygon(latlngs, { color, fillOpacity: 0.25 }).bindPopup(popupHtml).addTo(gis);
        } else if (feat.geojsonGeometry?.type === 'LineString' && Array.isArray(feat.geojsonGeometry.coordinates)) {
          const latlngs = feat.geojsonGeometry.coordinates.map(([lng, lat]) => [lat, lng]);
          L.polyline(latlngs, { color, weight: 4 }).bindPopup(popupHtml).addTo(gis);
        } else if (feat.latitude != null && feat.longitude != null) {
          L.marker([feat.latitude, feat.longitude], { icon: makeBadgeIcon(color, 'G') })
            .bindPopup(popupHtml)
            .addTo(gis);
          if (feat.radiusMeters > 0) {
            L.circle([feat.latitude, feat.longitude], {
              radius: feat.radiusMeters,
              color,
              fillOpacity: 0.08,
              weight: 1
            }).addTo(gis);
          }
        }
      });
    }
  }, [features, markersData, visibleLayers]);

  const handleManualQuickLocate = () => {
    if (!isValidLatLng(quickLat, quickLng)) {
      setBanner('warning', 'Latitude must be between -90 and 90, and Longitude between -180 and 180.');
      return;
    }
    const lat = Number(Number(quickLat).toFixed(6));
    const lng = Number(Number(quickLng).toFixed(6));
    showTempPreviewMarker(lat, lng, 'Manual Coordinate Preview', true);
    setBanner('info', `Centered map on ${lat}, ${lng}. Click "Save Preview Point" or "Add Point" to store it.`);
  };

  const handleUseCurrentLocation = (openFormAfter = false) => {
    if (!navigator.geolocation) {
      setBanner('warning', 'Browser geolocation is not supported. Please enter Latitude and Longitude manually.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setQuickLat(String(lat));
        setQuickLng(String(lng));
        showTempPreviewMarker(lat, lng, 'Current GPS Location', true);
        if (openFormAfter) {
          setForm((p) => ({
            ...p,
            geometryType: 'Point',
            latitude: lat,
            longitude: lng,
            geojsonGeometry: { type: 'Point', coordinates: [lng, lat] }
          }));
        }
        setBanner('success', `GPS location captured (${lat}, ${lng}). You can edit coordinates before saving.`);
        setGpsLoading(false);
      },
      (err) => {
        let msg = 'Unable to retrieve current GPS location. You can enter coordinates manually.';
        if (err.code === 1) msg = 'Location permission denied. Enable browser location access or enter coordinates manually.';
        if (err.code === 2) msg = 'GPS position unavailable. Enter Latitude and Longitude manually.';
        if (err.code === 3) msg = 'GPS request timed out. Enter Latitude and Longitude manually.';
        setBanner('warning', msg);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const finishDraftGeometry = () => {
    if (drawMode === 'Polygon' && draftPoints.length < 3) {
      setBanner('warning', 'Click at least 3 points on the map to create a Polygon.');
      return;
    }
    if (drawMode === 'LineString' && draftPoints.length < 2) {
      setBanner('warning', 'Click at least 2 points on the map to create a LineString.');
      return;
    }

    const avgLat = Number((draftPoints.reduce((s, p) => s + p[0], 0) / draftPoints.length).toFixed(6));
    const avgLng = Number((draftPoints.reduce((s, p) => s + p[1], 0) / draftPoints.length).toFixed(6));

    let geojsonGeometry = null;
    if (drawMode === 'Polygon') {
      const ring = draftPoints.map(([lat, lng]) => [lng, lat]);
      ring.push(ring[0]);
      geojsonGeometry = { type: 'Polygon', coordinates: [ring] };
    } else {
      geojsonGeometry = {
        type: 'LineString',
        coordinates: draftPoints.map(([lat, lng]) => [lng, lat])
      };
    }

    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      featureType: drawMode === 'Polygon' ? 'Protected Zone' : 'Firebreak',
      geometryType: drawMode,
      latitude: avgLat,
      longitude: avgLng,
      geojsonGeometry
    });
    setDraftPoints([]);
    setDrawMode('pan');
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    if (!form.name.trim()) {
      setFormError('Location Name is required');
      return;
    }
    if (!isValidLatLng(form.latitude, form.longitude)) {
      setFormError('Latitude must be between -90 and 90, and Longitude between -180 and 180.');
      return;
    }

    const lat = Number(form.latitude);
    const lng = Number(form.longitude);

    // Client-side duplicate save guard
    if (!editingItem) {
      const duplicate = features.find(
        (f) =>
          f.name.trim().toLowerCase() === form.name.trim().toLowerCase() &&
          Number(f.latitude) === lat &&
          Number(f.longitude) === lng
      );
      if (duplicate) {
        setFormError('A GIS location with this exact name and coordinates already exists.');
        return;
      }
    }

    setSaving(true);
    try {
      const geojsonGeometry =
        form.geometryType === 'Point'
          ? { type: 'Point', coordinates: [lng, lat] }
          : form.geojsonGeometry || { type: 'Point', coordinates: [lng, lat] };

      const payload = {
        ...form,
        name: form.name.trim(),
        latitude: lat,
        longitude: lng,
        radiusMeters: Number(form.radiusMeters || 0),
        geojsonGeometry
      };
      if (!payload.forest) delete payload.forest;

      if (editingItem) {
        await api.put(`/gis/${editingItem._id}`, payload);
        setBanner('success', `Updated GIS feature "${payload.name}".`);
      } else {
        await api.post('/gis', payload);
        setBanner('success', `Saved GIS feature "${payload.name}" to MongoDB.`);
      }
      layersRef.current.tempPin.clearLayers();
      setShowModal(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save GIS feature');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteItem) return;
    await api.delete(`/gis/${confirmDeleteItem._id}`);
    setConfirmDeleteItem(null);
    setBanner('success', 'GIS feature deleted.');
    loadData();
  };

  const handleExportGeoJson = async () => {
    const res = await api.get('/gis/export/geojson', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ecotrack_gis_features.geojson';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportGeoJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.post('/gis/import/geojson', parsed);
      setBanner('success', res.data.message);
      loadData();
    } catch (err) {
      setBanner('danger', err.response?.data?.message || 'Failed to import GeoJSON file');
    } finally {
      e.target.value = '';
    }
  };

  const focusFeatureOnMap = (feat) => {
    if (mapRef.current && feat.latitude != null && feat.longitude != null) {
      mapRef.current.setView([feat.latitude, feat.longitude], 10);
    }
  };

  return (
    <div>
      <PageHeader
        icon="bi-geo-alt"
        title="GIS Map Management"
        subtitle="Interactive OpenStreetMap layers, click-to-add Point/Polygon/LineString, manual/GPS coordinates & GeoJSON import/export."
        actions={
          <>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleExportGeoJson}>
              <i className="bi bi-download me-1" /> Export GeoJSON
            </button>
            {canWrite && (
              <>
                <label className="btn btn-outline-secondary btn-sm mb-0">
                  <i className="bi bi-upload me-1" /> Import GeoJSON
                  <input type="file" accept=".geojson,.json" hidden onChange={handleImportGeoJson} />
                </label>
                <button
                  type="button"
                  className="btn eco-btn-navy btn-sm"
                  onClick={() => {
                    setDrawMode('Point');
                    setDraftPoints([]);
                  }}
                >
                  <i className="bi bi-pin-map me-1" /> Add Point
                </button>
                <button
                  type="button"
                  className="btn eco-btn-primary btn-sm"
                  onClick={() => {
                    const lat = isValidLatLng(quickLat, quickLng) ? Number(quickLat) : 21.5;
                    const lng = isValidLatLng(quickLat, quickLng) ? Number(quickLng) : 79.0;
                    setEditingItem(null);
                    setForm({ ...EMPTY_FORM, latitude: lat, longitude: lng });
                    setFormError('');
                    setShowModal(true);
                  }}
                >
                  <i className="bi bi-plus-lg me-1" /> New Location Form
                </button>
              </>
            )}
          </>
        }
      />

      {notice.text && (
        <div className={`alert alert-${notice.type} py-2 small d-flex justify-content-between align-items-center`}>
          <span>{notice.text}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setNotice({ type: 'info', text: '' })} />
        </div>
      )}

      {/* Manual Coordinate & GPS Bar */}
      <div className="eco-card p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold mb-1">Latitude (-90 to 90)</label>
            <input
              type="number"
              step="any"
              className="form-control form-control-sm"
              value={quickLat}
              onChange={(e) => {
                setQuickLat(e.target.value);
                if (isValidLatLng(e.target.value, quickLng)) {
                  showTempPreviewMarker(e.target.value, quickLng, 'Coordinate Preview', true);
                }
              }}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold mb-1">Longitude (-180 to 180)</label>
            <input
              type="number"
              step="any"
              className="form-control form-control-sm"
              value={quickLng}
              onChange={(e) => {
                setQuickLng(e.target.value);
                if (isValidLatLng(quickLat, e.target.value)) {
                  showTempPreviewMarker(quickLat, e.target.value, 'Coordinate Preview', true);
                }
              }}
            />
          </div>
          <div className="col-12 col-md-6 d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline-success btn-sm" onClick={handleManualQuickLocate}>
              <i className="bi bi-crosshair me-1" /> Center &amp; Preview
            </button>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => handleUseCurrentLocation(false)}
              disabled={gpsLoading}
            >
              <i className="bi bi-compass me-1" /> {gpsLoading ? 'Locating...' : 'Use Current Location'}
            </button>
            {canWrite && (
              <button
                type="button"
                className="btn eco-btn-primary btn-sm"
                onClick={() => {
                  if (!isValidLatLng(quickLat, quickLng)) {
                    setBanner('warning', 'Enter valid Latitude (-90..90) and Longitude (-180..180) first.');
                    return;
                  }
                  const lat = Number(Number(quickLat).toFixed(6));
                  const lng = Number(Number(quickLng).toFixed(6));
                  setEditingItem(null);
                  setForm({
                    ...EMPTY_FORM,
                    geometryType: 'Point',
                    latitude: lat,
                    longitude: lng,
                    geojsonGeometry: { type: 'Point', coordinates: [lng, lat] }
                  });
                  setFormError('');
                  setShowModal(true);
                }}
              >
                Save Preview Point
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Map Controls & Interactive Leaflet Map */}
      <div className="eco-card p-3 mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="small fw-semibold">Layers:</span>
            {[
              { key: 'forests', label: 'Forests (F)', color: '#1b4332' },
              { key: 'wildlife', label: 'Wildlife (W)', color: '#0284c7' },
              { key: 'incidents', label: 'Incidents (!)', color: '#b91c1c' },
              { key: 'gis', label: 'GIS Features (G)', color: '#2d6a4f' }
            ].map((l) => (
              <label key={l.key} className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 mb-0">
                <input
                  type="checkbox"
                  checked={visibleLayers[l.key]}
                  onChange={(e) => setVisibleLayers((prev) => ({ ...prev, [l.key]: e.target.checked }))}
                />
                <span style={{ color: l.color, fontWeight: 600 }}>{l.label}</span>
              </label>
            ))}
          </div>

          {canWrite && (
            <div className="d-flex flex-wrap align-items-center gap-1">
              <span className="small fw-semibold me-1">Draw Mode:</span>
              {['pan', 'Point', 'Polygon', 'LineString'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`btn btn-sm ${drawMode === mode ? 'eco-btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => {
                    setDrawMode(mode);
                    setDraftPoints([]);
                  }}
                >
                  {mode === 'pan' ? 'Pan' : mode}
                </button>
              ))}
              {(drawMode === 'Polygon' || drawMode === 'LineString') && (
                <button type="button" className="btn btn-sm btn-success ms-1" onClick={finishDraftGeometry}>
                  Finish {drawMode} ({draftPoints.length} pts)
                </button>
              )}
            </div>
          )}
        </div>

        {drawMode !== 'pan' && (
          <div className="alert alert-warning py-1 px-2 small mb-2">
            {drawMode === 'Point'
              ? 'Click anywhere on the map to place a temporary marker and open the location form.'
              : `Click vertices on the map to draw a ${drawMode}, then click "Finish ${drawMode}".`}
          </div>
        )}

        <div ref={mapContainerRef} style={{ height: 430, width: '100%', borderRadius: 10, zIndex: 1 }} />
      </div>

      {/* Search & Filters */}
      <div className="eco-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-12 col-md-5">
            <input
              type="text"
              className="form-control"
              placeholder="Search GIS features..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All Feature Types</option>
              {FEATURE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Features Table */}
      <div className="eco-card overflow-hidden">
        <div className="table-responsive">
          <table className="table eco-table table-hover">
            <thead>
              <tr>
                <th>Location Name</th>
                <th>Type</th>
                <th>Geometry</th>
                <th>Forest</th>
                <th>Coordinates</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2].map((r) => (
                  <tr key={r}>
                    <td colSpan="7"><div className="eco-skeleton" /></td>
                  </tr>
                ))
              ) : features.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-4 text-muted">No GIS features found.</td></tr>
              ) : (
                features.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div className="fw-semibold">{item.name}</div>
                      {item.remarks && <small className="text-muted">{item.remarks}</small>}
                    </td>
                    <td>{item.featureType}</td>
                    <td>{item.geometryType}</td>
                    <td>{item.forest?.name || '—'}</td>
                    <td>{item.latitude}, {item.longitude}</td>
                    <td><StatusBadge value={item.status} /></td>
                    <td className="text-end text-nowrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success me-1"
                        onClick={() => focusFeatureOnMap(item)}
                        title="Focus on Map"
                      >
                        <i className="bi bi-crosshair" />
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary me-1"
                          onClick={() => {
                            setEditingItem(item);
                            setForm({
                              name: item.name,
                              featureType: item.featureType,
                              geometryType: item.geometryType,
                              forest: item.forest?._id || '',
                              latitude: item.latitude,
                              longitude: item.longitude,
                              radiusMeters: item.radiusMeters ?? 500,
                              status: item.status,
                              description: item.description || '',
                              remarks: item.remarks || '',
                              geojsonGeometry: item.geojsonGeometry || null
                            });
                            setFormError('');
                            setShowModal(true);
                          }}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setConfirmDeleteItem(item)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Location Create / Edit Modal */}
      {showModal && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">{editingItem ? 'Edit GIS Location' : 'Save GIS Location'}</h5>
                  <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
                </div>
                <div className="modal-body">
                  {formError && <div className="alert alert-danger py-2">{formError}</div>}
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Location Name *</label>
                      <input
                        className="form-control"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Feature Type</label>
                      <select
                        className="form-select"
                        value={form.featureType}
                        onChange={(e) => setForm((p) => ({ ...p, featureType: e.target.value }))}
                      >
                        {FEATURE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Geometry Type</label>
                      <select
                        className="form-select"
                        value={form.geometryType}
                        onChange={(e) => setForm((p) => ({ ...p, geometryType: e.target.value }))}
                      >
                        {['Point', 'Polygon', 'LineString'].map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Forest Reserve</label>
                      <select
                        className="form-select"
                        value={form.forest}
                        onChange={(e) => setForm((p) => ({ ...p, forest: e.target.value }))}
                      >
                        <option value="">None / Unassigned</option>
                        {markersData.forests.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Status</label>
                      <select
                        className="form-select"
                        value={form.status}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Latitude (-90 to 90) *</label>
                      <input
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        className="form-control"
                        value={form.latitude}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((p) => ({ ...p, latitude: val }));
                          if (isValidLatLng(val, form.longitude)) {
                            showTempPreviewMarker(val, form.longitude, form.name || 'Preview', true);
                          }
                        }}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">Longitude (-180 to 180) *</label>
                      <input
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        className="form-control"
                        value={form.longitude}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((p) => ({ ...p, longitude: val }));
                          if (isValidLatLng(form.latitude, val)) {
                            showTempPreviewMarker(form.latitude, val, form.name || 'Preview', true);
                          }
                        }}
                        required
                      />
                    </div>
                    <div className="col-md-4 d-flex flex-column justify-content-end">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => handleUseCurrentLocation(true)}
                        disabled={gpsLoading}
                      >
                        <i className="bi bi-compass me-1" /> {gpsLoading ? 'Locating...' : 'Use Current GPS'}
                      </button>
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Description</label>
                      <textarea
                        rows={2}
                        className="form-control"
                        value={form.description}
                        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Optional Remarks</label>
                      <input
                        className="form-control"
                        placeholder="Field notes, access restrictions, GPS accuracy note..."
                        value={form.remarks}
                        onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn eco-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Feature'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDeleteItem && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold text-danger">Delete GIS Feature</h5>
                <button type="button" className="btn-close" onClick={() => setConfirmDeleteItem(null)} />
              </div>
              <div className="modal-body small">
                Delete GIS feature <strong>{confirmDeleteItem.name}</strong> from MongoDB?
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmDeleteItem(null)}>Cancel</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={confirmDelete}>Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
