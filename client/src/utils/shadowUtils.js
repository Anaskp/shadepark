/**
 * Utility functions for calculating and projecting shadows
 */

import * as SunCalc from 'suncalc';

/**
 * Get sun position for a specific date, time, and location
 * @param {Date} date - Date object
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Object} - { altitude: number (radians), azimuth: number (radians) }
 */
export const getSunPosition = (date, lat, lng) => {
  const position = SunCalc.getPosition(date, lat, lng);
  return {
    altitude: position.altitude, // Sun altitude in radians (0 = horizon, π/2 = zenith)
    azimuth: position.azimuth,    // Sun azimuth in radians (0 = north, π/2 = east, π = south, 3π/2 = west)
  };
};

/**
 * Calculate shadow length based on building height and sun altitude
 * @param {number} buildingHeight - Height of building in meters
 * @param {number} sunAltitude - Sun altitude in radians
 * @returns {number} - Shadow length in meters
 */
export const calculateShadowLength = (buildingHeight, sunAltitude) => {
  if (sunAltitude <= 0) {
    return 1000;
  }
  
  return buildingHeight / Math.tan(sunAltitude);
};

/**
 * Convert distance in meters to degrees at a given latitude
 * @param {number} meters - Distance in meters
 * @param {number} lat - Latitude in degrees
 * @returns {number} - Distance in degrees (for longitude)
 */
const metersToDegreesLng = (meters, lat) => {
  const latRad = (lat * Math.PI) / 180;
  return meters / (111320 * Math.cos(latRad));
};

/**
 * Convert distance in meters to degrees (for latitude)
 * @param {number} meters - Distance in meters
 * @returns {number} - Distance in degrees (for latitude)
 */
const metersToDegreesLat = (meters) => {
  return meters / 111320;
};

/**
 * Project a point in the shadow direction
 * @param {Array<number>} point - [lng, lat] coordinates
 * @param {number} shadowLength - Shadow length in meters
 * @param {number} azimuth - Sun azimuth in radians
 * @param {number} lat - Latitude for accurate distance conversion
 * @returns {Array<number>} - Projected [lng, lat] coordinates
 */
const projectPoint = (point, shadowLength, azimuth, lat) => {
  const [lng, latCoord] = point;
  
  const shadowAzimuth = azimuth + Math.PI;
  
  const offsetX = shadowLength * Math.sin(shadowAzimuth); 
  const offsetY = shadowLength * Math.cos(shadowAzimuth);
  
  const offsetLng = metersToDegreesLng(offsetX, lat);
  const offsetLat = metersToDegreesLat(offsetY);
  
  return [lng + offsetLng, latCoord + offsetLat];
};

/**
 * Project a building polygon to create its shadow polygon
 * @param {Object} building - Building object with geometry and height
 * @param {Date} date - Date and time for shadow calculation
 * @param {number} centerLat - Latitude of the area center (for accurate distance conversion)
 * @param {number} centerLng - Longitude of the area center
 * @returns {Object|null} - Shadow polygon geometry or null if invalid
 */
export const projectBuildingShadow = (building, date, centerLat, centerLng) => {
  if (!building.geometry || !building.height) {
    return null;
  }
  
  try {
    const sunPos = getSunPosition(date, centerLat, centerLng);
    
    if (sunPos.altitude <= 0) {
      return null;
    }
    
    const shadowLength = calculateShadowLength(building.height, sunPos.altitude);
    
    const projectCoordinates = (coords) => {
      if (Array.isArray(coords[0])) {
        return coords.map(coord => {
          const [lng, lat] = coord;
          return projectPoint([lng, lat], shadowLength, sunPos.azimuth, lat);
        });
      }
      return projectPoint(coords, shadowLength, sunPos.azimuth, coords[1]);
    };
    
    const shadowRings = building.geometry.coordinates.map(ring => {
      const shadowRing = projectCoordinates(ring);
      
      // Ensure the ring is closed (first point equals last point)
      if (shadowRing.length > 0) {
        const first = shadowRing[0];
        const last = shadowRing[shadowRing.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          shadowRing.push([first[0], first[1]]);
        }
      }
      
      return shadowRing;
    });
    
    return {
      type: 'Polygon',
      coordinates: shadowRings,
    };
  } catch (error) {
    console.warn('Error calculating shadow for building:', error);
    return null;
  }
};

/**
 * Create shadow polygons for all buildings
 * @param {Array<Object>} buildings - Array of building objects
 * @param {Date} date - Date and time for shadow calculation
 * @param {number} centerLat - Latitude of the area center
 * @param {number} centerLng - Longitude of the area center
 * @returns {Array<Object>} - Array of shadow polygon geometries
 */
export const createShadowPolygons = (buildings, date, centerLat, centerLng) => {
  return buildings
    .map(building => projectBuildingShadow(building, date, centerLat, centerLng))
    .filter(shadow => shadow !== null);
};

/**
 * Helper function to remove closing point from a ring if present
 * @param {Array<Array<number>>} ring - Array of coordinate pairs
 * @returns {Array<Array<number>>} - Ring without duplicate closing point
 */
const removeClosingPoint = (ring) => {
  if (ring.length === 0) return ring;
  
  const first = ring[0];
  const last = ring[ring.length - 1];
  
  if (first[0] === last[0] && first[1] === last[1]) {
    return ring.slice(0, -1);
  }
  
  return ring;
};

/**
 * Create filled polygons connecting building vertices to shadow vertices
 * @param {Object} building - Building object with geometry
 * @param {Object} shadowGeometry - Shadow polygon geometry
 * @returns {Array<Object>} - Array of Polygon geometries for each connection face
 */
const createConnectionFaces = (building, shadowGeometry) => {
  if (!building.geometry || !shadowGeometry) {
    return [];
  }

  const connectionFaces = [];
  const buildingRings = building.geometry.coordinates;
  const shadowRings = shadowGeometry.coordinates;

  // Process each ring (outer ring and any holes)
  for (let ringIndex = 0; ringIndex < Math.min(buildingRings.length, shadowRings.length); ringIndex++) {
    const buildingRing = buildingRings[ringIndex];
    const shadowRing = shadowRings[ringIndex];

    // Remove closing point if present
    const buildingCoords = removeClosingPoint(buildingRing);
    const shadowCoords = removeClosingPoint(shadowRing);

    // Create a filled polygon for each pair of adjacent vertices
    // This creates a quad connecting building vertices to shadow vertices
    const numPoints = Math.min(buildingCoords.length, shadowCoords.length);
    for (let i = 0; i < numPoints; i++) {
      const nextIndex = (i + 1) % numPoints;
      
      // Create a quad: building[i] -> building[next] -> shadow[next] -> shadow[i] -> building[i]
      const face = {
        type: 'Polygon',
        coordinates: [[
          buildingCoords[i],
          buildingCoords[nextIndex],
          shadowCoords[nextIndex],
          shadowCoords[i],
          buildingCoords[i] // Close the polygon
        ]],
      };
      
      connectionFaces.push(face);
    }
  }

  return connectionFaces;
};

/**
 * Create filled connection polygons for all buildings and their shadows
 * @param {Array<Object>} buildings - Array of building objects
 * @param {Date} date - Date and time for shadow calculation
 * @param {number} centerLat - Latitude of the area center
 * @param {number} centerLng - Longitude of the area center
 * @returns {Array<Object>} - Array of Polygon geometries
 */
export const createShadowConnectionFaces = (buildings, date, centerLat, centerLng) => {
  const allFaces = [];

  buildings.forEach(building => {
    const shadowGeometry = projectBuildingShadow(building, date, centerLat, centerLng);
    if (shadowGeometry) {
      const faces = createConnectionFaces(building, shadowGeometry);
      allFaces.push(...faces);
    }
  });

  return allFaces;
};
