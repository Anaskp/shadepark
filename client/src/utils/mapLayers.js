/**
 * Utility functions for managing map layers (polygons, buildings, etc.)
 */

import { createShadowPolygons } from './shadowUtils';
import { sweptOuterRing, normalizeRing } from './polygonUtils';
import polygonClipping from 'polygon-clipping';

const { difference } = polygonClipping;

/**
 * Remove all polygon-related layers and sources from the map
 * @param {Object} map - MapLibre map instance
 */
export const removePolygonLayers = (map) => {
  const layers = ["polygon-fill", "polygon-outline", "polygon-points", "polygon-preview"];
  const sources = ["polygon", "polygon-preview"];

  layers.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.removeLayer(layerId);
    }
  });

  sources.forEach((sourceId) => {
    if (map.getSource(sourceId)) {
      map.removeSource(sourceId);
    }
  });
};

/**
 * Remove all building-related layers and sources from the map
 * @param {Object} map - MapLibre map instance
 */
export const removeBuildingsLayers = (map) => {
  const layers = ["buildings-fill", "buildings-outline", "shadows-fill", "shadows-outline", "shadow-connections-fill", "swept-areas-fill"];
  const sources = ["buildings", "shadows", "shadow-connections-fill", "swept-areas"];

  layers.forEach((layerId) => {
    if (map.getLayer(layerId)) {
      map.removeLayer(layerId);
    }
  });

  sources.forEach((sourceId) => {
    if (map.getSource(sourceId)) {
      map.removeSource(sourceId);
    }
  });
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
 */
export const displayBuildingsOnMap = (map, buildings, parkingPolygon = null) => {
  removeBuildingsLayers(map);

  if (!buildings || buildings.length === 0) {
    return;
  }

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

  // Add or update buildings source
  if (map.getSource("buildings")) {
    map.getSource("buildings").setData(buildingsGeojson);
  } else {
    map.addSource("buildings", {
      type: "geojson",
      data: buildingsGeojson,
    });
  }

  // Add fill and outline layers for buildings based on debug query parameter
  // ?debug=all | ?debug=building-fill,building-outline (comma-separated for multiple) | ?debug=building-fill
  const search = typeof globalThis !== 'undefined' && globalThis.location ? globalThis.location.search : '';
  const urlParams = new URLSearchParams(search);
  const rawDebug = urlParams.get('debug');
  const debugFlags = rawDebug ? rawDebug.split(',').map((s) => s.trim().toLowerCase()) : [];
  const hasAll = !rawDebug || debugFlags.includes('all');
  const showFill = urlParams.has('debug') && (hasAll || debugFlags.includes('building-fill'));
  const showOutline = urlParams.has('debug') && (hasAll || debugFlags.includes('building-outline'));
  const showSweptArea = urlParams.has('debug') && (hasAll || debugFlags.includes('swept-area'));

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

  // Display shadows if parking polygon is provided
  if (parkingPolygon) {
    displayShadowsOnMap(map, buildings, parkingPolygon, showSweptArea);
  } else if (!showSweptArea) {
    // Remove swept areas when no parking polygon and not debugging
    if (map.getLayer("swept-areas-fill")) map.removeLayer("swept-areas-fill");
    if (map.getSource("swept-areas")) map.removeSource("swept-areas");
  }
};

/**
 * Compute swept area features (swept area minus building) for a building and its shadow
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
    // Extract the outer ring (first ring) from the polygon
    const buildingRing = building.geometry.coordinates[0];
    const shadowRing = shadowGeometry.coordinates[0];
    
    const normalizedBuilding = normalizeRing(buildingRing);
    const normalizedShadow = normalizeRing(shadowRing);
    
    // Skip if rings don't have enough vertices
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
    
    const buildingPolygonForDiff = [[...normalizedBuilding, normalizedBuilding[0]]];
    
    const normalizedSwept = normalizeRing(sweptRing);
    const sweptPolygonForDiff = [[...normalizedSwept, normalizedSwept[0]]];
    
    // Compute: swept area - building = new area to fill
    const newAreaMultiPolygon = difference(sweptPolygonForDiff, buildingPolygonForDiff);
    
    const features = [];
    const coordinates = [];
    
    if (newAreaMultiPolygon && newAreaMultiPolygon.length > 0) {
      for (const polygon of newAreaMultiPolygon) {
        if (polygon && polygon.length > 0) {
          const outerRing = polygon[0];
          if (outerRing && outerRing.length >= 3) {
            coordinates.push(outerRing);
            
            features.push({
              type: "Feature",
              properties: {
                id: `swept-area-${index}-${features.length}`,
                buildingId: building.id,
              },
              geometry: {
                type: "Polygon",
                coordinates: [outerRing],
              },
            });
          }
        }
      }
    }
    
    return { features, coordinates };
  } catch (error) {
    console.warn(`Error computing swept area for building ${index}:`, error.message || error);
    return null;
  }
};

/**
 * Display shadow polygons on the map
 * @param {Object} map - MapLibre map instance
 * @param {Array<Object>} buildings - Array of building objects
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry for calculating sun position
 * @param {boolean} showSweptArea - Whether to draw swept areas (debug-controlled)
 */
const displayShadowsOnMap = (map, buildings, parkingPolygon, showSweptArea = false) => {
  try {
    const center = getPolygonCenter(parkingPolygon);
    
    const today = new Date();
    today.setHours(9, 0, 0, 0); // 9AM
    
    const shadowPolygons = createShadowPolygons(buildings, today, center.lat, center.lng);
    
    const buildingsCoords = {};
    const shadowsCoords = {};
    
    buildings.forEach((building, index) => {
      const buildingNum = index + 1;
      if (building.geometry?.coordinates) {
        buildingsCoords[buildingNum] = building.geometry.coordinates;
      }
    });
    
    shadowPolygons.forEach((shadowGeometry, index) => {
      const shadowNum = index + 1;
      if (shadowGeometry?.coordinates) {
        shadowsCoords[shadowNum] = shadowGeometry.coordinates;
      }
    });
    
    console.log('Buildings coordinates:', buildingsCoords);
    console.log('Shadows coordinates:', shadowsCoords);
    
    if (shadowPolygons.length === 0) {
      return;
    }

    const shadowFeatures = shadowPolygons.map((shadowGeometry, index) => ({
      type: "Feature",
      properties: {
        id: `shadow-${index}`,
      },
      geometry: shadowGeometry,
    }));

    const shadowsGeojson = {
      type: "FeatureCollection",
      features: shadowFeatures,
    };

    // Add or update shadows source
    if (map.getSource("shadows")) {
      map.getSource("shadows").setData(shadowsGeojson);
    } else {
      map.addSource("shadows", {
        type: "geojson",
        data: shadowsGeojson,
      });
    }

    // Compute and display swept areas only when debug allows
    if (showSweptArea) {
      const sweptAreaFeatures = [];
      const sweptAreasCoords = {};
      
      for (let i = 0; i < buildings.length; i++) {
        const building = buildings[i];
        const shadowGeometry = shadowPolygons[i];
        
        const result = computeSweptAreaFeatures(building, shadowGeometry, i);
        if (result) {
          sweptAreaFeatures.push(...result.features);
          const buildingNum = i + 1;
          if (result.coordinates.length > 0) {
            sweptAreasCoords[buildingNum] = result.coordinates;
          }
        }
      }
      
      console.log('Swept areas coordinates:', sweptAreasCoords);
      
      if (sweptAreaFeatures.length > 0) {
        const sweptAreasGeojson = {
          type: "FeatureCollection",
          features: sweptAreaFeatures,
        };
        
        if (map.getSource("swept-areas")) {
          map.getSource("swept-areas").setData(sweptAreasGeojson);
        } else {
          map.addSource("swept-areas", {
            type: "geojson",
            data: sweptAreasGeojson,
          });
        }
        
        if (!map.getLayer("swept-areas-fill")) {
          let beforeId = null;
          if (map.getLayer("buildings-outline")) {
            beforeId = "buildings-outline";
          } else if (map.getLayer("buildings-fill")) {
            beforeId = "buildings-fill";
          }
          map.addLayer({
            id: "swept-areas-fill",
            type: "fill",
            source: "swept-areas",
            paint: {
              "fill-color": "#1F2937",
              "fill-opacity": 0.3,
            },
          }, beforeId);
        }
      }
    } else {
      if (map.getLayer("swept-areas-fill")) map.removeLayer("swept-areas-fill");
      if (map.getSource("swept-areas")) map.removeSource("swept-areas");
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
  // Remove existing polygon layers
  if (map.getLayer("polygon-fill")) {
    map.removeLayer("polygon-fill");
  }
  if (map.getLayer("polygon-outline")) {
    map.removeLayer("polygon-outline");
  }
  if (map.getLayer("polygon-points")) {
    map.removeLayer("polygon-points");
  }
  if (map.getSource("polygon")) {
    map.removeSource("polygon");
  }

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

  // Add or update polygon source
  if (map.getSource("polygon")) {
    map.getSource("polygon").setData(geojson);
  } else {
    map.addSource("polygon", {
      type: "geojson",
      data: geojson,
    });
  }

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
    if (map.getLayer("polygon-preview")) {
      map.removeLayer("polygon-preview");
    }
    if (map.getSource("polygon-preview")) {
      map.removeSource("polygon-preview");
    }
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

  if (map.getSource("polygon-preview")) {
    map.getSource("polygon-preview").setData(previewLine);
  } else {
    map.addSource("polygon-preview", {
      type: "geojson",
      data: previewLine,
    });
  }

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

