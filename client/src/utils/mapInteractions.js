/**
 * Utility functions for managing map interactions (zoom, pan, rotate, etc.)
 */

/**
 * Enable all map interactions
 * @param {Object} map - MapLibre map instance
 */
export const enableMapInteractions = (map) => {
  map.scrollZoom.enable();
  map.boxZoom.enable();
  map.dragRotate.enable();
  map.dragPan.enable();
  map.keyboard.enable();
  map.doubleClickZoom.enable();
  map.touchZoomRotate.enable();
};

/**
 * Disable all map interactions
 * @param {Object} map - MapLibre map instance
 */
export const disableMapInteractions = (map) => {
  map.scrollZoom.disable();
  map.boxZoom.disable();
  map.dragRotate.disable();
  map.dragPan.disable();
  map.keyboard.disable();
  map.doubleClickZoom.disable();
  map.touchZoomRotate.disable();
};

