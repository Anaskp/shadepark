/**
 * Utility functions for managing map layers (polygons, buildings, etc.)
 */

import { createShadowPolygons, createShadowConnectionFaces } from './shadowUtils';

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
  const layers = ["buildings-fill", "buildings-outline", "shadows-fill", "shadow-connections-fill"];
  const sources = ["buildings", "shadows", "shadow-connections-fill"];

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

  // Add fill layer for buildings (only if debug query parameter is present)
  const search = typeof globalThis !== 'undefined' && globalThis.location ? globalThis.location.search : '';
  const urlParams = new URLSearchParams(search);
  const isDebug = urlParams.has('debug');
  
  if (isDebug && !map.getLayer("buildings-fill")) {
    map.addLayer({
      id: "buildings-fill",
      type: "fill",
      source: "buildings",
      paint: {
        "fill-color": "#EF4444",
        "fill-opacity": 0.4,
      },
    });
  } else if (!isDebug && map.getLayer("buildings-fill")) {
    // Remove the layer if debug is not present
    map.removeLayer("buildings-fill");
  }

  // Add outline layer for buildings
  if (!map.getLayer("buildings-outline")) {
    map.addLayer({
      id: "buildings-outline",
      type: "line",
      source: "buildings",
      paint: {
        "line-color": "#DC2626",
        "line-width": 2,
      },
    });
  }

  // Display shadows if parking polygon is provided
  if (parkingPolygon) {
    displayShadowsOnMap(map, buildings, parkingPolygon);
  }
};

/**
 * Display shadow polygons on the map
 * @param {Object} map - MapLibre map instance
 * @param {Array<Object>} buildings - Array of building objects
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry for calculating sun position
 */
const displayShadowsOnMap = (map, buildings, parkingPolygon) => {
  try {
    const center = getPolygonCenter(parkingPolygon);
    
    const today = new Date();
    today.setHours(9, 0, 0, 0); // 9AM
    
    const shadowPolygons = createShadowPolygons(buildings, today, center.lat, center.lng);
    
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

    // Add fill layer for shadows (below buildings)
    if (!map.getLayer("shadows-fill")) {
      // Insert before buildings-outline (which always exists) or buildings-fill (if debug is on)
      const beforeId = map.getLayer("buildings-fill") ? "buildings-fill" : "buildings-outline";
      map.addLayer({
        id: "shadows-fill",
        type: "fill",
        source: "shadows",
        paint: {
          "fill-color": "#1F2937",
          "fill-opacity": 0.3,
        },
      }, beforeId);
    }

    // Create and display filled connection faces between building and shadow
    const connectionFaces = createShadowConnectionFaces(buildings, today, center.lat, center.lng);
    
    if (connectionFaces.length > 0) {
      const connectionFaceFeatures = connectionFaces.map((faceGeometry, index) => ({
        type: "Feature",
        properties: {
          id: `connection-face-${index}`,
        },
        geometry: faceGeometry,
      }));

      const connectionsFacesGeojson = {
        type: "FeatureCollection",
        features: connectionFaceFeatures,
      };

      // Add or update shadow connections fill source
      if (map.getSource("shadow-connections-fill")) {
        map.getSource("shadow-connections-fill").setData(connectionsFacesGeojson);
      } else {
        map.addSource("shadow-connections-fill", {
          type: "geojson",
          data: connectionsFacesGeojson,
        });
      }

      // Add filled connection faces layer
      if (!map.getLayer("shadow-connections-fill")) {
        map.addLayer({
          id: "shadow-connections-fill",
          type: "fill",
          source: "shadow-connections-fill",
          paint: {
            "fill-color": "#1F2937", // Same as shadow fill
            "fill-opacity": 0.3,
          },
        }, "shadows-fill"); // Insert after shadows fill
      }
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

