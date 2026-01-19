/**
 * Service for fetching building data from the backend
 */
import axios from "axios";

/**
 * Fetch buildings within a parking polygon for a given time range
 * @param {Object} parkingPolygon - GeoJSON Polygon geometry
 * @param {Object} timeRange - { fromTime: string, toTime: string }
 * @returns {Promise<Array<Object>>} - Array of building objects
 */
export const fetchBuildings = async (parkingPolygon, timeRange) => {
  const backendUri = import.meta.env.VITE_BACKEND_URI || "http://localhost:5001";
  
  const response = await axios.post(`${backendUri}/api/buildings`, {
    parkingPolygon: parkingPolygon,
    timeRange: timeRange,
  });

  if (response?.data?.data?.buildings) {
    return response.data.data.buildings;
  }

  return [];
};

