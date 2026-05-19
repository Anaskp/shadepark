/**
 * Service for fetching building data from the backend
 */
import axios from "axios";

const getBackendUri = () =>
  import.meta.env.VITE_BACKEND_URI || "http://localhost:5001";

/**
 * Wake backend from cold start (e.g. Render). Uses /ping — /health is often
 * blocked by Brave, Ulaa, and other built-in blockers.
 * Fire-and-forget; no need to await or handle errors.
 */
export const pingHealth = () => {
  const backendUri = getBackendUri();
  axios.get(`${backendUri}/ping`).catch(() => {});
};

/**
 * Fetch buildings within a parking polygon for a given time range
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry
 * @param {Object} timeRange - { fromTime: string, toTime: string }
 * @returns {Promise<Array<Object>>} - Array of building objects
 */
export const fetchBuildings = async (parkingPolygon, timeRange) => {
  const backendUri = getBackendUri();

  const response = await axios.post(`${backendUri}/api/buildings`, {
    parkingPolygon: parkingPolygon,
    timeRange: timeRange,
  });

  if (response?.data?.data?.buildings) {
    return response.data.data.buildings;
  }

  return [];
};

