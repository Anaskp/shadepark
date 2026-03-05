/**
 * Utility functions for managing map layers (polygons, buildings, etc.)
 */

import { createShadowPolygons, getSunPosition } from './shadowUtils';
import { sweptOuterRing, normalizeRing, pointInPolygon, pointInMultipolygon } from './polygonUtils';
import polygonClipping from 'polygon-clipping';

const { difference, intersection, union } = polygonClipping;

/** Target parking grid cell size in meters (~one car width). */
const PARKING_CELL_SIZE_METERS = 3;

/** Debug URL flags: ?debug=all | ?debug=building-fill,building-outline,swept-area */
const DEBUG = {
  ALL: 'all',
  BUILDING_FILL: 'building-fill',
  BUILDING_OUTLINE: 'building-outline',
  SWEPT_AREA: 'swept-area',
};

/**
 * Parse debug query parameter from the current URL and return which debug layers to show.
 * Only active in development (Vite: import.meta.env.DEV); production ignores ?debug=.
 * @returns {{ showFill: boolean, showOutline: boolean, showSweptArea: boolean }}
 */
const getDebugLayerFlags = () => {
  if (!import.meta.env.DEV) {
    return { showFill: false, showOutline: false, showSweptArea: false };
  }
  const search = typeof globalThis !== 'undefined' && globalThis.location ? globalThis.location.search : '';
  const urlParams = new URLSearchParams(search);
  if (!urlParams.has('debug')) {
    return { showFill: false, showOutline: false, showSweptArea: false };
  }
  const raw = urlParams.get('debug') ?? '';
  const flags = raw ? raw.split(',').map((s) => s.trim().toLowerCase()) : [];
  const hasAll = !raw || flags.includes(DEBUG.ALL);
  return {
    showFill: hasAll || flags.includes(DEBUG.BUILDING_FILL),
    showOutline: hasAll || flags.includes(DEBUG.BUILDING_OUTLINE),
    showSweptArea: hasAll || flags.includes(DEBUG.SWEPT_AREA),
  };
};

/**
 * Set or add a GeoJSON source on the map.
 * If the source exists, updates its data; otherwise adds the source.
 * @param {Object} map - MapLibre map instance
 * @param {string} sourceId - Source ID
 * @param {Object} geojson - GeoJSON data (FeatureCollection, etc.)
 */
const setOrAddGeoJSONSource = (map, sourceId, geojson) => {
  if (map.getSource(sourceId)) {
    map.getSource(sourceId).setData(geojson);
  } else {
    map.addSource(sourceId, {
      type: "geojson",
      data: geojson,
    });
  }
};

/**
 * Remove layers from the map if they exist.
 * @param {Object} map - MapLibre map instance
 * @param {string[]} layerIds - Layer IDs to remove
 */
const removeLayersIfExist = (map, layerIds) => {
  layerIds.forEach((id) => {
    if (map.getLayer(id)) map.removeLayer(id);
  });
};

/**
 * Remove sources from the map if they exist.
 * @param {Object} map - MapLibre map instance
 * @param {string[]} sourceIds - Source IDs to remove
 */
const removeSourcesIfExist = (map, sourceIds) => {
  sourceIds.forEach((id) => {
    if (map.getSource(id)) map.removeSource(id);
  });
};

/**
 * Convert polygon-clipping result (array of polygons) to GeoJSON geometry.
 * @param {Array} multipolygon - polygon-clipping result: [polygon, ...], each polygon = [ring, ...holes]
 * @returns {Object|null} - GeoJSON Polygon or MultiPolygon, or null if empty
 */
const multipolygonToGeojson = (multipolygon) => {
  if (!multipolygon || multipolygon.length === 0) return null;
  if (multipolygon.length === 1) {
    return { type: "Polygon", coordinates: multipolygon[0] };
  }
  return { type: "MultiPolygon", coordinates: multipolygon };
};

/**
 * Compute parking slot analysis: intersection (in shadow) and difference (sunny) with swept areas.
 * @param {Object} parkingPolygon - GeoJSON Polygon { type, coordinates }
 * @param {Array<Object>} sweptAreaFeatures - Array of GeoJSON features with Polygon geometry
 * @returns {{ inShadow: Object|null, sunny: Object|null }} - GeoJSON geometries for green (shadow) and red (sunny)
 */
const computeParkingAnalysis = (parkingPolygon, sweptAreaFeatures) => {
  if (!parkingPolygon?.coordinates?.[0] || parkingPolygon.coordinates[0].length < 3) {
    return { inShadow: null, sunny: null };
  }
  const parkingRing = parkingPolygon.coordinates[0];
  const parkingNorm = normalizeRing(parkingRing);
  const parkingForClip = [[...parkingNorm, parkingNorm[0]]];

  if (!sweptAreaFeatures || sweptAreaFeatures.length === 0) {
    return {
      inShadow: null,
      sunny: { type: "Polygon", coordinates: [parkingForClip[0]] },
    };
  }

  const sweptPolygons = sweptAreaFeatures.map((f) => {
    const ring = f.geometry?.coordinates?.[0];
    if (!ring || ring.length < 3) return null;
    const norm = normalizeRing(ring);
    return [[...norm, norm[0]]];
  }).filter(Boolean);

  let sweptUnion = sweptPolygons[0];
  for (let i = 1; i < sweptPolygons.length; i++) {
    sweptUnion = union(sweptUnion, sweptPolygons[i]);
  }
  if (!sweptUnion || sweptUnion.length === 0) {
    return {
      inShadow: null,
      sunny: { type: "Polygon", coordinates: [parkingForClip[0]] },
    };
  }

  const inShadow = intersection(parkingForClip, sweptUnion);
  const sunny = difference(parkingForClip, sweptUnion);
  return {
    inShadow: multipolygonToGeojson(inShadow),
    sunny: multipolygonToGeojson(sunny),
  };
};

/**
 * Parse "HH:mm" string to hours and minutes.
 * @param {string} timeStr - "HH:mm"
 * @returns {{ h: number, m: number }} or null
 */
const parseTimeString = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;
  const parts = timeStr.trim().split(":");
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) || 0;
  if (Number.isNaN(h) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h, m };
};

/**
 * Generate 15-minute interval timestamps for today between fromTime and toTime (inclusive).
 * @param {string} fromTime - "HH:mm"
 * @param {string} toTime - "HH:mm"
 * @param {Date} [baseDate] - Date to use for day (default: today)
 * @returns {Date[]}
 */
const getFifteenMinuteTimestamps = (fromTime, toTime, baseDate = new Date()) => {
  const from = parseTimeString(fromTime);
  const to = parseTimeString(toTime);
  if (!from || !to) return [];
  const fromMinutes = from.h * 60 + from.m;
  let toMinutes = to.h * 60 + to.m;
  if (toMinutes <= fromMinutes) toMinutes += 24 * 60;
  const timestamps = [];
  for (let m = fromMinutes; m <= toMinutes; m += 15) {
    const d = new Date(baseDate);
    d.setHours(0, 0, 0, 0);
    d.setMinutes(d.getMinutes() + m);
    timestamps.push(d);
  }
  return timestamps;
};

/**
 * Get bounding box of a GeoJSON polygon [minLng, minLat, maxLng, maxLat].
 * @param {Object} polygon - GeoJSON Polygon
 * @returns {[number, number, number, number]|null}
 */
const getPolygonBounds = (polygon) => {
  const ring = polygon?.coordinates?.[0];
  if (!ring || ring.length === 0) return null;
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  for (const [lng, lat] of ring) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLng, minLat, maxLng, maxLat];
};

/**
 * Get grid resolution (cells per axis) so each cell is roughly targetCellMeters (e.g. one car ~3m).
 * @param {Object} parkingPolygon - GeoJSON Polygon
 * @param {number} targetCellMeters - Target cell size in meters
 * @returns {number} - Grid resolution (clamped between 8 and 80)
 */
const getGridResolutionForParking = (parkingPolygon, targetCellMeters = PARKING_CELL_SIZE_METERS) => {
  const bbox = getPolygonBounds(parkingPolygon);
  if (!bbox) return 20;
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const centerLat = (minLat + maxLat) / 2;
  const latRad = (centerLat * Math.PI) / 180;
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos(latRad);
  const widthM = (maxLng - minLng) * metersPerDegLng;
  const heightM = (maxLat - minLat) * metersPerDegLat;
  const res = Math.round(Math.max(widthM, heightM) / targetCellMeters);
  return Math.max(8, Math.min(80, res));
};

/**
 * Convert swept area features to a single polygon-clipping multipolygon (union of all).
 * @param {Array<Object>} sweptAreaFeatures - GeoJSON features with Polygon geometry
 * @returns {Array<Array<Array<number>>>} - polygon-clipping multipolygon or empty array
 */
const sweptFeaturesToUnionMultipolygon = (sweptAreaFeatures) => {
  if (!sweptAreaFeatures || sweptAreaFeatures.length === 0) return [];
  const polygons = sweptAreaFeatures.map((f) => {
    const ring = f.geometry?.coordinates?.[0];
    if (!ring || ring.length < 3) return null;
    const norm = normalizeRing(ring);
    return [[...norm, norm[0]]];
  }).filter(Boolean);
  if (polygons.length === 0) return [];
  let result = polygons[0];
  for (let i = 1; i < polygons.length; i++) {
    result = union(result, polygons[i]);
  }
  return result;
};

/**
 * Centroid of a polygon-clipping ring (excludes duplicate closing point).
 * @param {Array<Array<number>>} ring - Closed ring [[lng,lat], ...]
 * @returns {[number, number]} - [lng, lat]
 */
const ringCentroid = (ring) => {
  if (!ring || ring.length === 0) return [0, 0];
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring;
  let sumLng = 0, sumLat = 0;
  for (const [lng, lat] of pts) {
    sumLng += lng;
    sumLat += lat;
  }
  return [sumLng / pts.length, sumLat / pts.length];
};

/**
 * Build polygon-clipping multipolygon (union) of all building footprints.
 * Used to treat "inside building" as shaded when scoring parking slots.
 * @param {Array<Object>} buildings - Array of { geometry: { coordinates } }
 * @returns {Array<Array<Array<number>>>} - polygon-clipping multipolygon or empty array
 */
const buildingsToUnionMultipolygon = (buildings) => {
  if (!buildings?.length) return [];
  const polygons = buildings.map((b) => {
    const ring = b.geometry?.coordinates?.[0];
    if (!ring || ring.length < 3) return null;
    const norm = normalizeRing(ring);
    return [[...norm, norm[0]]];
  }).filter(Boolean);
  if (polygons.length === 0) return [];
  let result = polygons[0];
  for (let i = 1; i < polygons.length; i++) {
    result = union(result, polygons[i]);
  }
  return result;
};

/**
 * Build a grid of scored cells over the parking polygon (score = fraction of time in shadow).
 * Each cell is clipped to the parking polygon so there is no blank space at edges.
 * Shade = inside swept union, or sun below horizon (night = full shade).
 * @param {Object} parkingPolygon - GeoJSON Polygon
 * @param {Array<Array>} sweptUnionsPerTimestamp - For each timestamp, polygon-clipping multipolygon (swept union)
 * @param {boolean[]} [isSunUpPerTimestamp] - For each timestamp, true if sun above horizon; if false, that time counts as full shade
 * @param {number} [gridRes] - Cells per axis; if omitted, computed from parking size (~3m per cell)
 * @returns {Array<Object>} - GeoJSON features with property score (0–1)
 */
const computeParkingScoreGrid = (parkingPolygon, sweptUnionsPerTimestamp, isSunUpPerTimestamp, gridRes) => {
  const resolution = gridRes ?? getGridResolutionForParking(parkingPolygon);
  const bbox = getPolygonBounds(parkingPolygon);
  if (!bbox) return [];
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const numTimestamps = sweptUnionsPerTimestamp.length;
  if (numTimestamps === 0) return [];
  const sunUp = isSunUpPerTimestamp && isSunUpPerTimestamp.length === numTimestamps ? isSunUpPerTimestamp : null;

  const parkingRing = parkingPolygon.coordinates[0];
  const parkingNorm = normalizeRing(parkingRing);
  const parkingForClip = [[...parkingNorm, parkingNorm[0]]];

  const stepLng = (maxLng - minLng) / resolution;
  const stepLat = (maxLat - minLat) / resolution;
  const halfStepLng = stepLng / 2;
  const halfStepLat = stepLat / 2;
  const features = [];

  for (let i = 0; i < resolution; i++) {
    for (let j = 0; j < resolution; j++) {
      const lng = minLng + (i + 0.5) * stepLng;
      const lat = minLat + (j + 0.5) * stepLat;
      const cellRing = [
        [lng - halfStepLng, lat - halfStepLat],
        [lng + halfStepLng, lat - halfStepLat],
        [lng + halfStepLng, lat + halfStepLat],
        [lng - halfStepLng, lat + halfStepLat],
        [lng - halfStepLng, lat - halfStepLat],
      ];
      const cellPolygon = [cellRing];
      const clipped = intersection(cellPolygon, parkingForClip);
      if (!clipped || clipped.length === 0 || (clipped[0] && clipped[0].length === 0)) continue;

      let reprPoint = [lng, lat];
      if (!pointInPolygon(reprPoint, parkingPolygon)) {
        const firstPoly = clipped[0];
        const firstRing = firstPoly?.[0];
        if (firstRing) reprPoint = ringCentroid(firstRing);
      }
      let inShadowCount = 0;
      for (let t = 0; t < numTimestamps; t++) {
        const inShade = (sunUp && !sunUp[t]) || pointInMultipolygon(reprPoint, sweptUnionsPerTimestamp[t]);
        if (inShade) inShadowCount++;
      }
      const score = numTimestamps > 0 ? inShadowCount / numTimestamps : 0;
      const geometry = multipolygonToGeojson(clipped);
      if (!geometry) continue;
      features.push({
        type: "Feature",
        properties: { score: Math.round(score * 100) / 100 },
        geometry,
      });
    }
  }
  return features;
};

/**
 * Remove all polygon-related layers and sources from the map
 * @param {Object} map - MapLibre map instance
 */
export const removePolygonLayers = (map) => {
  removeLayersIfExist(map, ["polygon-fill", "polygon-outline", "polygon-points", "polygon-preview"]);
  removeSourcesIfExist(map, ["polygon", "polygon-preview"]);
};

/**
 * Remove all building-related layers and sources from the map
 * @param {Object} map - MapLibre map instance
 */
export const removeBuildingsLayers = (map) => {
  removeLayersIfExist(map, [
    "buildings-fill", "buildings-outline",
    "shadows-fill", "shadows-outline", "shadow-connections-fill", "swept-areas-fill",
    "parking-in-shadow-fill", "parking-sunny-fill", "parking-analysis-fill",
  ]);
  removeSourcesIfExist(map, ["buildings", "shadows", "shadow-connections-fill", "swept-areas", "parking-analysis"]);
};

/**
 * Calculate center point of a polygon
 * @param {Object} polygon - GeoJSON Polygon geometry
 * @returns {Object} - { lat: number, lng: number }
 */
const getPolygonCenter = (polygon) => {
  if (!polygon?.coordinates?.[0]) {
    return { lat: 0, lng: 0 };
  }

  const coords = polygon.coordinates[0];
  let sumLat = 0;
  let sumLng = 0;
  let count = 0;

  coords.forEach(coord => {
    const [lng, lat] = coord;
    sumLng += lng;
    sumLat += lat;
    count++;
  });

  return {
    lat: sumLat / count,
    lng: sumLng / count,
  };
};

/**
 * Display buildings and their shadows on the map
 * @param {Object} map - MapLibre map instance
 * @param {Array<Object>} buildings - Array of building objects with id, height, and geometry
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry for calculating sun position
 * @param {Object} [timeRange] - { fromTime: string "HH:mm", toTime: string "HH:mm" } for 15-min scoring; if omitted, single 9AM is used
 */
export const displayBuildingsOnMap = (map, buildings, parkingPolygon = null, timeRange = null) => {
  removeBuildingsLayers(map);

  const hasBuildings = buildings && buildings.length > 0;
  const { showFill, showOutline, showSweptArea } = getDebugLayerFlags();

  if (hasBuildings) {
    const buildingFeatures = buildings.map((building) => ({
      type: "Feature",
      properties: {
        id: building.id,
        height: building.height,
      },
      geometry: building.geometry,
    }));

    const buildingsGeojson = {
      type: "FeatureCollection",
      features: buildingFeatures,
    };

    setOrAddGeoJSONSource(map, "buildings", buildingsGeojson);

    if (showFill && !map.getLayer("buildings-fill")) {
      map.addLayer({
        id: "buildings-fill",
        type: "fill",
        source: "buildings",
        paint: {
          "fill-color": "#EF4444",
          "fill-opacity": 0.4,
        },
      });
    } else if (!showFill && map.getLayer("buildings-fill")) {
      map.removeLayer("buildings-fill");
    }

    if (showOutline && !map.getLayer("buildings-outline")) {
      map.addLayer({
        id: "buildings-outline",
        type: "line",
        source: "buildings",
        paint: {
          "line-color": "#DC2626",
          "line-width": 2,
        },
      });
    } else if (!showOutline && map.getLayer("buildings-outline")) {
      map.removeLayer("buildings-outline");
    }
  }

  const showParkingGradient = !hasBuildings || !(showFill || showOutline || showSweptArea);
  if (parkingPolygon && timeRange?.fromTime != null && timeRange?.toTime != null) {
    displayShadowsOnMap(map, hasBuildings ? buildings : [], parkingPolygon, timeRange, showSweptArea, showParkingGradient);
  } else if (!showSweptArea) {
    removeLayersIfExist(map, ["swept-areas-fill", "parking-analysis-fill", "parking-in-shadow-fill", "parking-sunny-fill"]);
    removeSourcesIfExist(map, ["swept-areas", "parking-analysis"]);
  }
};

/**
 * Compute swept area features (building ∪ shadow outline) for a building and its shadow.
 * Building footprint is included so scoring can treat "in swept union" as shade without a separate check.
 * @param {Object} building - Building object with geometry
 * @param {Object} shadowGeometry - Shadow polygon geometry
 * @param {number} index - Building index
 * @returns {Object|null} - Object with features and coordinates, or null if invalid
 */
const computeSweptAreaFeatures = (building, shadowGeometry, index) => {
  if (!building?.geometry?.coordinates?.[0] || !shadowGeometry?.coordinates?.[0]) {
    return null;
  }

  try {
    const buildingRing = building.geometry.coordinates[0];
    const shadowRing = shadowGeometry.coordinates[0];

    const normalizedBuilding = normalizeRing(buildingRing);
    const normalizedShadow = normalizeRing(shadowRing);

    if (normalizedBuilding.length < 3) {
      console.warn(`Skipping building ${index}: building ring has only ${normalizedBuilding.length} vertices (need at least 3)`);
      return null;
    }
    if (normalizedShadow.length < 3) {
      console.warn(`Skipping building ${index}: shadow ring has only ${normalizedShadow.length} vertices (need at least 3)`);
      return null;
    }
    if (normalizedBuilding.length !== normalizedShadow.length) {
      console.warn(`Skipping building ${index}: vertex count mismatch (building: ${normalizedBuilding.length}, shadow: ${normalizedShadow.length})`);
      return null;
    }

    const sweptRing = sweptOuterRing(buildingRing, shadowRing);
    if (!sweptRing || sweptRing.length < 3) {
      console.warn(`Skipping building ${index}: swept ring computation resulted in invalid geometry`);
      return null;
    }

    const normalizedSwept = normalizeRing(sweptRing);
    const outerRing = [...normalizedSwept, normalizedSwept[0]];

    const features = [{
      type: "Feature",
      properties: { id: `swept-area-${index}-0`, buildingId: building.id },
      geometry: { type: "Polygon", coordinates: [outerRing] },
    }];
    return { features, coordinates: [outerRing] };
  } catch (error) {
    console.warn(`Error computing swept area for building ${index}:`, error.message || error);
    return null;
  }
};

/**
 * Display shadow polygons and parking analysis on the map.
 * Time range is required: scores parking over 15-min intervals and shows red→yellow→green gradient.
 * @param {Object} map - MapLibre map instance
 * @param {Array<Object>} buildings - Array of building objects
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry
 * @param {Object} timeRange - { fromTime: "HH:mm", toTime: "HH:mm" } (required)
 * @param {boolean} [showSweptArea=false] - Whether to draw swept areas (debug)
 * @param {boolean} [showParkingGradient=true] - If false (e.g. debug mode), do not show red/yellow/green parking score layer
 */
const displayShadowsOnMap = (map, buildings, parkingPolygon, timeRange, showSweptArea = false, showParkingGradient = true) => {
  try {
    const timestamps = getFifteenMinuteTimestamps(timeRange.fromTime, timeRange.toTime);
    if (timestamps.length === 0) return;

    const center = getPolygonCenter(parkingPolygon);
    const sweptUnionsPerTimestamp = [];
    const isSunUpPerTimestamp = timestamps.map((date) => getSunPosition(date, center.lat, center.lng).altitude > 0);
    let lastShadowPolygons = [];
    let lastSweptAreaFeatures = [];

    for (const date of timestamps) {
      const shadowPolygons = createShadowPolygons(buildings, date, center.lat, center.lng);
      lastShadowPolygons = shadowPolygons;
      const sweptAreaFeatures = [];
      for (let i = 0; i < buildings.length; i++) {
        const result = computeSweptAreaFeatures(buildings[i], shadowPolygons[i], i);
        if (result) sweptAreaFeatures.push(...result.features);
      }
      lastSweptAreaFeatures = sweptAreaFeatures;
      const unionMulti = sweptFeaturesToUnionMultipolygon(sweptAreaFeatures);
      sweptUnionsPerTimestamp.push(unionMulti);
    }

    setOrAddGeoJSONSource(map, "shadows", {
      type: "FeatureCollection",
      features: lastShadowPolygons
        .map((g, i) => (g ? { type: "Feature", properties: { id: `shadow-${i}` }, geometry: g } : null))
        .filter(Boolean),
    });

    if (showSweptArea && lastSweptAreaFeatures.length > 0) {
      setOrAddGeoJSONSource(map, "swept-areas", {
        type: "FeatureCollection",
        features: lastSweptAreaFeatures,
      });
      if (!map.getLayer("swept-areas-fill")) {
        let beforeId = map.getLayer("buildings-outline") ? "buildings-outline" : (map.getLayer("buildings-fill") || undefined);
        map.addLayer({
          id: "swept-areas-fill",
          type: "fill",
          source: "swept-areas",
          paint: { "fill-color": "#1F2937", "fill-opacity": 0.3 },
        }, beforeId);
      }
    } else {
      removeLayersIfExist(map, ["swept-areas-fill"]);
      removeSourcesIfExist(map, ["swept-areas"]);
    }

    removeLayersIfExist(map, ["polygon-fill", "parking-in-shadow-fill", "parking-sunny-fill", "parking-analysis-fill"]);

    if (showParkingGradient) {
      const gridFeatures = computeParkingScoreGrid(parkingPolygon, sweptUnionsPerTimestamp, isSunUpPerTimestamp);
      if (gridFeatures.length > 0) {
        setOrAddGeoJSONSource(map, "parking-analysis", {
          type: "FeatureCollection",
          features: gridFeatures,
        });
        if (!map.getLayer("parking-analysis-fill")) {
          map.addLayer({
            id: "parking-analysis-fill",
            type: "fill",
            source: "parking-analysis",
            paint: {
              "fill-color": [
                "interpolate",
                ["linear"],
                ["get", "score"],
                0, "#EF4444",
                0.2, "#F97316",
                0.4, "#EAB308",
                0.6, "#A3E635",
                0.8, "#22C55E",
                1, "#16A34A",
              ],
              "fill-opacity": 0.6,
            },
          });
        }
      } else {
        removeSourcesIfExist(map, ["parking-analysis"]);
      }
    } else {
      removeSourcesIfExist(map, ["parking-analysis"]);
    }
  } catch (error) {
    console.warn("Shadow visualization not available. Please install suncalc: npm install suncalc", error);
  }
};

/**
 * Update polygon visualization on the map
 * @param {Object} map - MapLibre map instance
 * @param {Array<Array<number>>} points - Array of [lng, lat] coordinates
 * @param {boolean} closed - Whether the polygon is closed
 */
export const updatePolygonOnMap = (map, points, closed = false) => {
  removeLayersIfExist(map, ["polygon-fill", "polygon-outline", "polygon-points", "parking-in-shadow-fill", "parking-sunny-fill", "parking-analysis-fill"]);
  removeSourcesIfExist(map, ["polygon", "parking-analysis"]);

  if (points.length === 0) return;

  const coordinates = closed && points.length >= 3
    ? [...points, points[0]]
    : points;

  const features = [
    {
      type: "Feature",
      geometry: {
        type: closed && points.length >= 3 ? "Polygon" : "LineString",
        coordinates: closed && points.length >= 3 ? [coordinates] : coordinates,
      },
    },
  ];

  if (closed && points.length >= 3) {
    points.forEach((point) => {
      features.push({
        type: "Feature",
        geometry: {
          type: "Point",
          coordinates: point,
        },
      });
    });
  } else if (points.length > 0) {
    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: points[0],
      },
    });
    
    if (points.length > 1) {
      const firstPoint = points[0];
      const lastPoint = points.at(-1);
      if (firstPoint[0] !== lastPoint[0] || firstPoint[1] !== lastPoint[1]) {
        features.push({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: lastPoint,
          },
        });
      }
    }
  }

  const geojson = {
    type: "FeatureCollection",
    features: features,
  };

  setOrAddGeoJSONSource(map, "polygon", geojson);

  // Add fill layer (only if closed)
  if (closed && points.length >= 3) {
    if (!map.getLayer("polygon-fill")) {
      map.addLayer({
        id: "polygon-fill",
        type: "fill",
        source: "polygon",
        filter: ["==", "$type", "Polygon"],
        paint: {
          "fill-color": "#6366F1",
          "fill-opacity": 0.2,
        },
      });
    }
  }

  // Add outline layer
  if (!map.getLayer("polygon-outline")) {
    map.addLayer({
      id: "polygon-outline",
      type: "line",
      source: "polygon",
      filter: ["in", "$type", "LineString", "Polygon"],
      paint: {
        "line-color": "#6366F1",
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    });
  }

  // Add points layer
  if (!map.getLayer("polygon-points")) {
    map.addLayer({
      id: "polygon-points",
      type: "circle",
      source: "polygon",
      filter: ["==", "$type", "Point"],
      paint: {
        "circle-radius": 6,
        "circle-color": "#4F46E5",
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff",
      },
    });
  }
};

/**
 * Update preview line from last point to mouse position
 * @param {Object} map - MapLibre map instance
 * @param {Array<Array<number>>} points - Array of [lng, lat] coordinates
 * @param {Array<number>|null} mousePosition - [lng, lat] mouse position or null
 * @param {boolean} isPolygonClosed - Whether the polygon is closed
 */
export const updatePreviewLine = (map, points, mousePosition, isPolygonClosed) => {
  if (!mousePosition || points.length === 0 || isPolygonClosed) {
    removeLayersIfExist(map, ["polygon-preview"]);
    removeSourcesIfExist(map, ["polygon-preview"]);
    return;
  }

  const lastPoint = points.at(-1);
  const previewLine = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [lastPoint, mousePosition],
        },
      },
    ],
  };

  setOrAddGeoJSONSource(map, "polygon-preview", previewLine);

  if (!map.getLayer("polygon-preview")) {
    map.addLayer({
      id: "polygon-preview",
      type: "line",
      source: "polygon-preview",
      paint: {
        "line-color": "#4F46E5",
        "line-width": 2,
        "line-dasharray": [2, 2],
        "line-opacity": 0.6,
      },
    });
  }
};

