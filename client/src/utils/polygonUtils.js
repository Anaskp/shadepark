/**
 * Utility functions for polygon operations
 */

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

