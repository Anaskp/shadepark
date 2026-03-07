/**
 * Utility functions for geolocation operations
 */

/**
 * Promise-based wrapper for navigator.geolocation.getCurrentPosition
 * @param {Object} options - Geolocation options
 * @returns {Promise<GeolocationPosition>}
 */
export const getCurrentPosition = (options) => {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
};

/**
 * Get initial center coordinates for the map
 * Attempts to get user's current location, falls back to default coordinates
 * @param {Array<number>} fallbackCenter - [longitude, latitude] fallback coordinates
 * @returns {Promise<Array<number>>} - [longitude, latitude]
 */
export const getInitialCenter = async (fallbackCenter = [75.7842895286332, 11.249374725885966]) => {
  if (!navigator.geolocation) {
    return fallbackCenter;
  }

  const geolocationOptions = {
    enableHighAccuracy: true,
    timeout: 5000,
    maximumAge: 0,
  };

  try {
    if (navigator.permissions) {
      const permissionStatus = await navigator.permissions.query({
        name: "geolocation",
      });

      if (permissionStatus.state === "granted") {
        try {
          const position = await getCurrentPosition(geolocationOptions);
          return [position.coords.longitude, position.coords.latitude];
        } catch {
          return fallbackCenter;
        }
      } else {
        return fallbackCenter;
      }
    } else {
      try {
        const position = await getCurrentPosition(geolocationOptions);
        return [position.coords.longitude, position.coords.latitude];
      } catch {
        return fallbackCenter;
      }
    }
  } catch {
    try {
      const position = await getCurrentPosition(geolocationOptions);
      return [position.coords.longitude, position.coords.latitude];
    } catch {
      return fallbackCenter;
    }
  }
};

/**
 * Get error message for geolocation errors
 * @param {GeolocationPositionError} error - The geolocation error
 * @returns {Object} - Object with title and message
 */
export const getGeolocationError = (error) => {
  let errorTitle = "Location Error";
  let errorMessage = "Unable to retrieve your location";

  switch (error.code) {
    case error.PERMISSION_DENIED:
      errorTitle = "Permission Denied";
      errorMessage = "Location access denied. Please enable location permissions in your browser settings.";
      break;
    case error.POSITION_UNAVAILABLE:
      errorTitle = "Location Unavailable";
      errorMessage = "Location information is unavailable.";
      break;
    case error.TIMEOUT:
      errorTitle = "Request Timeout";
      errorMessage = "Location request timed out. Please try again.";
      break;
  }

  return { errorTitle, errorMessage };
};

