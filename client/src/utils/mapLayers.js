/**
 * Utility functions for managing map layers (polygons, buildings, etc.)
 */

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
  const layers = ["buildings-fill", "buildings-outline"];
  const sources = ["buildings"];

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
 * Display buildings on the map
 * @param {Object} map - MapLibre map instance
 * @param {Array<Object>} buildings - Array of building objects with id, height, and geometry
 */
export const displayBuildingsOnMap = (map, buildings) => {
  removeBuildingsLayers(map);

  if (!buildings || buildings.length === 0) {
    return;
  }

  const features = buildings.map((building) => ({
    type: "Feature",
    properties: {
      id: building.id,
      height: building.height,
    },
    geometry: building.geometry,
  }));

  const geojson = {
    type: "FeatureCollection",
    features: features,
  };

  // Add or update buildings source
  if (map.getSource("buildings")) {
    map.getSource("buildings").setData(geojson);
  } else {
    map.addSource("buildings", {
      type: "geojson",
      data: geojson,
    });
  }

  // Add fill layer for buildings
  if (!map.getLayer("buildings-fill")) {
    map.addLayer({
      id: "buildings-fill",
      type: "fill",
      source: "buildings",
      paint: {
        "fill-color": "#EF4444",
        "fill-opacity": 0.4,
      },
    });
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

