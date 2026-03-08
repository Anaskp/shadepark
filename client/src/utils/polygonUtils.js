/**
 * Utility functions for polygon operations
 */

import polygonClipping from 'polygon-clipping';

const { union } = polygonClipping;

/**
 * Check if two points are near each other on the map
 * @param {Array<number>} point1 - [lng, lat] coordinates
 * @param {Array<number>} point2 - [lng, lat] coordinates
 * @param {Object} map - MapLibre map instance
 * @param {number} threshold - Pixel distance threshold (default: 20)
 * @returns {boolean} - True if points are within threshold
 */
export const isPointNearPoint = (point1, point2, map, threshold = 20) => {
  const point1Pixels = map.project(point1);
  const point2Pixels = map.project(point2);
  const distance = Math.sqrt(
    Math.pow(point1Pixels.x - point2Pixels.x, 2) +
    Math.pow(point1Pixels.y - point2Pixels.y, 2)
  );
  return distance < threshold;
};

/**
 * Create a closed polygon from points array
 * Ensures the polygon is properly closed (first point equals last point)
 * @param {Array<Array<number>>} points - Array of [lng, lat] coordinates
 * @returns {Array<Array<number>>} - Closed polygon coordinates
 */
export const createClosedPolygon = (points) => {
  if (points.length < 3) {
    throw new Error("Polygon must have at least 3 points");
  }

  const closedCoordinates = points.map(point => [Number(point[0]), Number(point[1])]);
  const firstPoint = closedCoordinates[0];
  const lastPoint = closedCoordinates.at(-1);

  const isAlreadyClosed = firstPoint[0] === lastPoint[0] && firstPoint[1] === lastPoint[1];

  if (!isAlreadyClosed) {
    closedCoordinates.push([Number(firstPoint[0]), Number(firstPoint[1])]);
  }

  return closedCoordinates;
};

/**
 * Extract points from a polygon geometry
 * Removes the closing point if present
 * @param {Object} polygon - GeoJSON Polygon geometry
 * @returns {Array<Array<number>>} - Array of [lng, lat] coordinates
 */
export const extractPointsFromPolygon = (polygon) => {
  if (!polygon?.coordinates?.[0]) {
    return [];
  }

  const coordinates = polygon.coordinates[0];
  
  // Check if polygon is already closed (first point equals last point)
  if (coordinates.length > 0 &&
      coordinates[0][0] === coordinates[coordinates.length - 1][0] &&
      coordinates[0][1] === coordinates[coordinates.length - 1][1]) {
    return coordinates.slice(0, -1);
  }

  return coordinates;
};

/**
 * Ray-casting: test if point [lng, lat] is inside a ring (closed polygon boundary).
 * @param {Array<number>} point - [lng, lat]
 * @param {Array<Array<number>>} ring - Closed ring [[lng, lat], ...]
 * @returns {boolean}
 */
export const pointInRing = (point, ring) => {
  if (!ring || ring.length < 3) return false;
  const [x, y] = point;
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
};

/**
 * Test if point is inside a polygon (first ring = outer).
 * @param {Array<number>} point - [lng, lat]
 * @param {Object} polygon - GeoJSON Polygon { coordinates: [outerRing, ...holes] }
 * @returns {boolean}
 */
export const pointInPolygon = (point, polygon) => {
  if (!polygon?.coordinates?.[0]) return false;
  const outer = polygon.coordinates[0];
  if (!pointInRing(point, outer)) return false;
  for (let k = 1; k < polygon.coordinates.length; k++) {
    if (pointInRing(point, polygon.coordinates[k])) return false;
  }
  return true;
};

/**
 * Test if point is inside a multipolygon (polygon-clipping format: array of polygons, each [ring]).
 * @param {Array<number>} point - [lng, lat]
 * @param {Array<Array<Array<number>>>} multipolygon - [polygon, ...], each polygon = [ring]
 * @returns {boolean}
 */
export const pointInMultipolygon = (point, multipolygon) => {
  if (!multipolygon || multipolygon.length === 0) return false;
  for (const polygon of multipolygon) {
    if (polygon?.[0] && pointInRing(point, polygon[0])) return true;
  }
  return false;
};

/**
 * Get a canonical Polygon geometry from a building as returned by the API.
 * Handles GeoJSON Polygon, MultiPolygon, and Feature (nested geometry).
 * Production (e.g. Supabase/PostGIS) may return a different shape than local Docker.
 * @param {Object} building - { id, height, geometry } where geometry may be Polygon, Feature, or MultiPolygon
 * @returns {{ type: "Polygon", coordinates: [number[][]] } | null} - Polygon with outer ring, or null if invalid/empty
 */
export const getCanonicalBuildingGeometry = (building) => {
  const raw = building?.geometry;
  if (!raw) return null;
  const geom = raw.type === "Feature" ? raw.geometry : raw;
  if (!geom?.coordinates || !Array.isArray(geom.coordinates)) return null;

  let ring = null;
  if (geom.type === "Polygon") {
    ring = geom.coordinates[0];
  } else if (geom.type === "MultiPolygon") {
    const firstPoly = geom.coordinates[0];
    ring = firstPoly && firstPoly[0];
  }
  if (!ring || ring.length < 3) return null;
  return { type: "Polygon", coordinates: [ring] };
};

/**
 * Normalize a ring by removing duplicate closing point if it exists
 * @param {Array<Array<number>>} ring - Array of [lng, lat] coordinates
 * @returns {Array<Array<number>>} - Normalized ring without duplicate closing point
 */
export const normalizeRing = (ring) => {
  if (ring.length === 0) return ring;
  
  const first = ring[0];
  const last = ring[ring.length - 1];
  
  // Remove closing point if it's a duplicate of the first point
  if (first[0] === last[0] && first[1] === last[1]) {
    return ring.slice(0, -1);
  }
  
  return ring;
};

/**
 * Validate that two rings have equal vertex count
 * @param {Array<Array<number>>} ring1 - First ring
 * @param {Array<Array<number>>} ring2 - Second ring
 * @throws {Error} If vertex counts don't match
 */
const validateEqualVertexCount = (ring1, ring2) => {
  if (ring1.length !== ring2.length) {
    throw new Error(
      `Vertex count mismatch: building ring has ${ring1.length} vertices, ` +
      `shadow ring has ${ring2.length} vertices`
    );
  }
  
  if (ring1.length < 3) {
    throw new Error('Rings must have at least 3 vertices');
  }
};

/**
 * Build a quad polygon for an edge connecting building to shadow
 * @param {Array<number>} b1 - First building vertex [lng, lat]
 * @param {Array<number>} b2 - Second building vertex [lng, lat]
 * @param {Array<number>} s2 - Second shadow vertex [lng, lat]
 * @param {Array<number>} s1 - First shadow vertex [lng, lat]
 * @returns {Array<Array<Array<number>>>} - Quad polygon in polygon-clipping format
 */
const buildQuad = (b1, b2, s2, s1) => {
  return [[b1, b2, s2, s1, b1]]; // Close the quad
};

/**
 * Compute the swept polygon between a building ring and its translated shadow ring
 * Returns the full area covered (building + shadow + side faces) as a MultiPolygon
 * @param {Array<Array<number>>} buildingRing - Building ring coordinates [lng, lat]
 * @param {Array<Array<number>>} shadowRing - Shadow ring coordinates [lng, lat]
 * @returns {Array<Array<Array<Array<number>>>>} - MultiPolygon in polygon-clipping format
 */
export const sweptMultiPolygon = (buildingRing, shadowRing) => {
  // Normalize rings (remove duplicate closing point if exists)
  const normalizedBuilding = normalizeRing(buildingRing);
  const normalizedShadow = normalizeRing(shadowRing);
  
  validateEqualVertexCount(normalizedBuilding, normalizedShadow);
  
  const numVertices = normalizedBuilding.length;
  
  // Build quads for each edge
  const quads = [];
  for (let i = 0; i < numVertices; i++) {
    const nextIndex = (i + 1) % numVertices;
    const quad = buildQuad(
      normalizedBuilding[i],
      normalizedBuilding[nextIndex],
      normalizedShadow[nextIndex],
      normalizedShadow[i]
    );
    quads.push(quad);
  }
  
  const buildingPolygon = [[...normalizedBuilding, normalizedBuilding[0]]];
  const shadowPolygon = [[...normalizedShadow, normalizedShadow[0]]];
  
  // Union: building + shadow + all quads
  const allPolygons = [buildingPolygon, shadowPolygon, ...quads];
  
  // Union all polygons together
  let result = allPolygons[0];
  for (let i = 1; i < allPolygons.length; i++) {
    result = union(result, allPolygons[i]);
  }
  
  return result;
};

/**
 * Compute the swept polygon and return only the largest outer boundary ring
 * @param {Array<Array<number>>} buildingRing - Building ring coordinates [lng, lat]
 * @param {Array<Array<number>>} shadowRing - Shadow ring coordinates [lng, lat]
 * @returns {Array<Array<number>>} - Largest outer boundary ring [lng, lat] coordinates (closed)
 */
export const sweptOuterRing = (buildingRing, shadowRing) => {
  const multiPolygon = sweptMultiPolygon(buildingRing, shadowRing);
  
  if (multiPolygon.length === 0) {
    throw new Error('Swept polygon computation resulted in empty geometry');
  }
  
  let largestRing = null;
  let largestArea = 0;
  
  for (const polygon of multiPolygon) {
    if (polygon.length > 0) {
      const outerRing = polygon[0];
      
      // Calculate approximate area using shoelace formula
      let area = 0;
      for (let i = 0; i < outerRing.length - 1; i++) {
        area += outerRing[i][0] * outerRing[i + 1][1];
        area -= outerRing[i + 1][0] * outerRing[i][1];
      }
      area = Math.abs(area) / 2;
      
      if (area > largestArea) {
        largestArea = area;
        largestRing = outerRing;
      }
    }
  }
  
  if (!largestRing) {
    throw new Error('No valid outer ring found in swept polygon');
  }
  
  // Ensure the ring is closed (first point equals last point)
  const normalized = normalizeRing(largestRing);
  return [...normalized, normalized[0]];
};

/**
 * Compute swept polygons for all buildings and their corresponding shadows
 * @param {Object} buildings - Object mapping building IDs to their coordinate data
 *                          Format: buildings[id][0][0] = array of [lng, lat] coordinates
 * @param {Object} shadows - Object mapping shadow IDs to their coordinate data
 *                         Format: shadows[id][0][0] = array of [lng, lat] coordinates
 * @returns {Object} - Object mapping building IDs to swept polygon results
 *                     Each result contains:
 *                     - multiPolygon: Full MultiPolygon geometry
 *                     - outerRing: Largest outer boundary ring
 */
export const computeAllSwept = (buildings, shadows) => {
  const results = {};
  
  // Loop through all building IDs
  for (const id in buildings) {
    if (!buildings[id] || !buildings[id][0] || !buildings[id][0][0]) {
      console.warn(`Skipping building ${id}: invalid building data`);
      continue;
    }
    
    if (!shadows[id] || !shadows[id][0] || !shadows[id][0][0]) {
      console.warn(`Skipping building ${id}: no corresponding shadow found`);
      continue;
    }
    
    try {
      const buildingRing = buildings[id][0][0];
      const shadowRing = shadows[id][0][0];
      
      const multiPolygon = sweptMultiPolygon(buildingRing, shadowRing);
      const outerRing = sweptOuterRing(buildingRing, shadowRing);
      
      results[id] = {
        multiPolygon,
        outerRing,
      };
    } catch (error) {
      console.error(`Error computing swept polygon for building ${id}:`, error);
    }
  }
  
  return results;
};
