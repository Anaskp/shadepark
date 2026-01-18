import { useState, useEffect, useRef, useCallback } from "react";

/**
 * Custom hook for managing parking area selection mode
 * @param {Object} mapRef - Reference to the map instance
 * @returns {Object} - { isSetParking, handleSetParking, handleCancel, handleDone, isPolygonClosed }
 */
export const useParkingSelection = (mapRef) => {
  const [isSetParking, setIsSetParking] = useState(false);
  const [isPolygonClosed, setIsPolygonClosed] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState([]);
  const clickHandlerRef = useRef(null);
  const mouseMoveHandlerRef = useRef(null);

  const enableMapInteractions = (map) => {
    map.scrollZoom.enable();
    map.boxZoom.enable();
    map.dragRotate.enable();
    map.dragPan.enable();
    map.keyboard.enable();
    map.doubleClickZoom.enable();
    map.touchZoomRotate.enable();
  };

  const removePolygonLayers = (map) => {
    if (map.getLayer("polygon-fill")) {
      map.removeLayer("polygon-fill");
    }
    if (map.getLayer("polygon-outline")) {
      map.removeLayer("polygon-outline");
    }
    if (map.getLayer("polygon-points")) {
      map.removeLayer("polygon-points");
    }
    if (map.getLayer("polygon-preview")) {
      map.removeLayer("polygon-preview");
    }
    if (map.getSource("polygon")) {
      map.removeSource("polygon");
    }
    if (map.getSource("polygon-preview")) {
      map.removeSource("polygon-preview");
    }
  };

  const updatePolygonOnMap = useCallback((map, points, closed = false) => {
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
        const lastPoint = points[points.length - 1];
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

    // Add source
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
  }, []);

  const isPointNearPoint = useCallback((point1, point2, map, threshold = 20) => {
    const point1Pixels = map.project(point1);
    const point2Pixels = map.project(point2);
    const distance = Math.sqrt(
      Math.pow(point1Pixels.x - point2Pixels.x, 2) +
      Math.pow(point1Pixels.y - point2Pixels.y, 2)
    );
    return distance < threshold;
  }, []);

  const updatePreviewLine = useCallback((map, points, mousePosition) => {
    if (!mousePosition || points.length === 0 || isPolygonClosed) {
      if (map.getLayer("polygon-preview")) {
        map.removeLayer("polygon-preview");
      }
      if (map.getSource("polygon-preview")) {
        map.removeSource("polygon-preview");
      }
      return;
    }

    const lastPoint = points[points.length - 1];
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
  }, [isPolygonClosed]);

  const resetParkingSelection = (map) => {
    if (clickHandlerRef.current) {
      map.off("click", clickHandlerRef.current);
      clickHandlerRef.current = null;
    }

    if (mouseMoveHandlerRef.current) {
      map.off("mousemove", mouseMoveHandlerRef.current);
      mouseMoveHandlerRef.current = null;
    }

    removePolygonLayers(map);

    setIsSetParking(false);
    setIsPolygonClosed(false);
    setPolygonPoints([]);
    enableMapInteractions(map);
  };

  const handleSetParking = (setModal) => {
    const map = mapRef.current;
    if (!map) return;

    const currentZoom = map.getZoom();

    if (currentZoom <= 17) {
      setModal({
        isOpen : true,
        title  : "Zoom Required",
        message: "Please zoom in (zoom level greater than 17) to select a parking area.",
      });
      return;
    }

    setPolygonPoints([]);
    setIsPolygonClosed(false);
    setIsSetParking(true);

    map.scrollZoom.disable();
    map.boxZoom.disable();
    map.dragRotate.disable();
    map.dragPan.disable();
    map.keyboard.disable();
    map.doubleClickZoom.disable();
    map.touchZoomRotate.disable();
  };

  const handleCancel = () => {
    const map = mapRef.current;
    if (!map) return;
    resetParkingSelection(map);
  };

  const handleDone = () => {
    const map = mapRef.current;
    if (!map) return;
    
    if (polygonPoints.length < 3) {
      console.error("Polygon must have at least 3 points");
      return null;
    }
    
    const closedCoordinates = polygonPoints.map(point => {
      return [Number(point[0]), Number(point[1])];
    });
    
    const firstPoint = closedCoordinates[0];
    const lastPoint = closedCoordinates.at(-1);
    
    const isAlreadyClosed = firstPoint[0] === lastPoint[0] && firstPoint[1] === lastPoint[1];
    
    if (!isAlreadyClosed) {
      closedCoordinates.push([Number(firstPoint[0]), Number(firstPoint[1])]);
    }
    
    const parkingPolygon = {
      type: "Polygon",
      coordinates: [closedCoordinates]
    };
    
    resetParkingSelection(map);
    
    // TODO: Handle the completed polygon here
    console.log("Polygon completed (GeoJSON):", parkingPolygon);
    
    return parkingPolygon;
  };

  const handleRemoveLastPoint = useCallback(() => {
    const map = mapRef.current;
    if (!map || !isSetParking) return;

    setPolygonPoints((currentPoints) => {
      if (currentPoints.length === 0) return currentPoints;

      const updatedPoints = currentPoints.slice(0, -1);
      
      setIsPolygonClosed(false);
      
      setTimeout(() => {
        updatePolygonOnMap(map, updatedPoints, false);
        updatePreviewLine(map, updatedPoints, null);
      }, 0);
      
      return updatedPoints;
    });
  }, [isSetParking, updatePolygonOnMap, updatePreviewLine]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isSetParking || isPolygonClosed) {
      if (clickHandlerRef.current) {
        map?.off("click", clickHandlerRef.current);
        clickHandlerRef.current = null;
      }
      if (mouseMoveHandlerRef.current) {
        map?.off("mousemove", mouseMoveHandlerRef.current);
        mouseMoveHandlerRef.current = null;
      }
      return;
    }

    const handleMapClick = (e) => {
      if (isPolygonClosed) return;
      
      const newPoint = [e.lngLat.lng, e.lngLat.lat];
      
      setPolygonPoints((currentPoints) => {
        if (currentPoints.length >= 3 && currentPoints[0]) {
          if (isPointNearPoint(currentPoints[0], newPoint, map)) {
            const closedPoints = currentPoints;
            setTimeout(() => {
              setIsPolygonClosed(true);
              updatePolygonOnMap(map, closedPoints, true);
              updatePreviewLine(map, closedPoints, null);
            }, 0);
            return closedPoints;
          }
        }

        const updatedPoints = [...currentPoints, newPoint];
        
        setTimeout(() => {
          setIsPolygonClosed((prevClosed) => {
            updatePolygonOnMap(map, updatedPoints, prevClosed);
            return prevClosed;
          });
        }, 0);
        
        return updatedPoints;
      });
    };

    const handleMouseMove = (e) => {
      if (isPolygonClosed) return;
      
      const mousePosition = [e.lngLat.lng, e.lngLat.lat];
      updatePreviewLine(map, polygonPoints, mousePosition);
    };

    map.on("click", handleMapClick);
    map.on("mousemove", handleMouseMove);
    clickHandlerRef.current = handleMapClick;
    mouseMoveHandlerRef.current = handleMouseMove;

    return () => {
      if (clickHandlerRef.current) {
        map.off("click", clickHandlerRef.current);
        clickHandlerRef.current = null;
      }
      if (mouseMoveHandlerRef.current) {
        map.off("mousemove", mouseMoveHandlerRef.current);
        mouseMoveHandlerRef.current = null;
      }
    };
  }, [isSetParking, isPointNearPoint, updatePolygonOnMap, updatePreviewLine, polygonPoints, isPolygonClosed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isSetParking) return;

    updatePolygonOnMap(map, polygonPoints, isPolygonClosed);
  }, [polygonPoints, isPolygonClosed, isSetParking]);

  return { 
    isSetParking, 
    handleSetParking, 
    handleCancel, 
    handleDone,
    handleRemoveLastPoint,
    isPolygonClosed,
    setIsPolygonClosed,
    polygonPoints
  };
};

