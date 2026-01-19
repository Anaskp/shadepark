/**
 * Utility functions for time operations and formatting
 */

/**
 * Format a Date object to HH:mm time string
 * @param {Date} date - Date object to format
 * @returns {string} - Time string in HH:mm format
 */
export const formatTime = (date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

/**
 * Get current time formatted as HH:mm
 * @returns {string} - Current time in HH:mm format
 */
export const getCurrentTime = () => {
  return formatTime(new Date());
};

/**
 * Get a time X hours from now, rounded to the nearest hour
 * @param {number} hoursFromNow - Number of hours to add (default: 5)
 * @returns {string} - Time string in HH:mm format
 */
export const getFutureTime = (hoursFromNow = 5) => {
  const date = new Date();
  date.setHours(date.getHours() + hoursFromNow);
  date.setMinutes(0);
  date.setSeconds(0);
  date.setMilliseconds(0);
  return formatTime(date);
};

/**
 * Get default time range (current time to 5 hours from now)
 * @returns {Object} - { fromTime: string, toTime: string }
 */
export const getDefaultTimeRange = () => {
  return {
    fromTime: getCurrentTime(),
    toTime: getFutureTime(5),
  };
};

