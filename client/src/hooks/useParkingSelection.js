import { useState, useEffect, useRef, useCallback } from "react";
import { enableMapInteractions, disableMapInteractions } from "../utils/mapInteractions";
import { removePolygonLayers, displayBuildingsOnMap, updatePolygonOnMap, updatePreviewLine, getDebugTimeFromUrl } from "../utils/mapLayers";
import { isPointNearPoint, createClosedPolygon, extractPointsFromPolygon } from "../utils/polygonUtils";
import { fetchBuildings as fetchBuildingsService } from "../services/buildingsService";

/**
 * Custom hook for managing parking area selection mode
 * @param {Object} mapRef - Reference to the map instance
 * @returns {Object} - { isSetParking, handleSetParking, handleCancel, handleDone, isPolygonClosed, ... }
 */
export const useParkingSelection = (mapRef) => {
  const [isSetParking, setIsSetParking] = useState(false);
  const [isPolygonClosed, setIsPolygonClosed] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showTimeSelection, setShowTimeSelection] = useState(false);
  const [pendingPolygon, setPendingPolygon] = useState(null);
  const [hasParkingAnalysis, setHasParkingAnalysis] = useState(false);
  const clickHandlerRef = useRef(null);
  const mouseMoveHandlerRef = useRef(null);

  const resetParkingSelection = useCallback((map) => {
    if (clickHandlerRef.current) {
      map.off("click", clickHandlerRef.current);
      clickHandlerRef.current = null;
    }

    if (mouseMoveHandlerRef.current) {
      map.off("mousemove", mouseMoveHandlerRef.current);
      mouseMoveHandlerRef.current = null;
    }

    removePolygonLayers(map);
    setHasParkingAnalysis(false);

    setIsSetParking(false);
    setIsPolygonClosed(false);
    setPolygonPoints([]);
    enableMapInteractions(map);
  }, []);

  const handleSetParking = useCallback((setModal) => {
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
    setHasParkingAnalysis(false);
    disableMapInteractions(map);
  }, []);

  const handleCancel = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    resetParkingSelection(map);
  }, [resetParkingSelection]);

  const handleBackToDrawing = useCallback(() => {
    const map = mapRef.current;
    if (!map || !pendingPolygon) return;
    
    setShowTimeSelection(false);
    
    const points = extractPointsFromPolygon(pendingPolygon);
    setPolygonPoints(points);
    setIsPolygonClosed(true);
    
    disableMapInteractions(map);
    updatePolygonOnMap(map, points, true);
    
    setPendingPolygon(null);
    setIsSetParking(true);
  }, [pendingPolygon]);

  const fetchBuildings = useCallback(async (parkingPolygon, timeRange, setModal) => {
    const map = mapRef.current;
    if (!map) return;

    setIsLoading(true);

    try {
      const buildings = await fetchBuildingsService(parkingPolygon, timeRange);

      displayBuildingsOnMap(map, buildings ?? [], parkingPolygon, timeRange);
      setHasParkingAnalysis(true);
    } catch (error) {
      console.error("Error fetching buildings:", error);
      if (setModal) {
        setModal({
          isOpen: true,
          title: "Error",
          message: error.response?.data?.message || error.message || "Failed to fetch buildings. Please try again.",
        });
      }
    } finally {
      setIsLoading(false);
      setIsSetParking(false);
      setIsPolygonClosed(false);
      setPolygonPoints([]);
      setShowTimeSelection(false);
      setPendingPolygon(null);
    }
  }, []);

  const handleDone = useCallback((setModal) => {
    const map = mapRef.current;
    if (!map) return;

    if (polygonPoints.length < 3) {
      if (setModal) {
        setModal({
          isOpen : true,
          title  : "Polygon Not Valid",
          message: "Polygon must have at least 3 points.",
        });
      }
      return null;
    }

    let parkingPolygon;
    try {
      const closedCoordinates = createClosedPolygon(polygonPoints);
      parkingPolygon = {
        type: "Polygon",
        coordinates: [closedCoordinates]
      };
    } catch (error) {
      if (setModal) {
        setModal({
          isOpen : true,
          title  : "Polygon Not Valid",
          message: error.message || "Polygon must have at least 3 points.",
        });
      }
      return null;
    }

    if (clickHandlerRef.current) {
      map.off("click", clickHandlerRef.current);
      clickHandlerRef.current = null;
    }
    if (mouseMoveHandlerRef.current) {
      map.off("mousemove", mouseMoveHandlerRef.current);
      mouseMoveHandlerRef.current = null;
    }

    enableMapInteractions(map);

    const debugTime = getDebugTimeFromUrl();
    if (debugTime) {
      fetchBuildings(parkingPolygon, { fromTime: debugTime, toTime: debugTime }, setModal);
      return parkingPolygon;
    }

    setPendingPolygon(parkingPolygon);
    setShowTimeSelection(true);

    return parkingPolygon;
  }, [polygonPoints, fetchBuildings]);

  const handleRemoveLastPoint = useCallback(() => {
    const map = mapRef.current;
    if (!map || !isSetParking) return;

    setPolygonPoints((currentPoints) => {
      if (currentPoints.length === 0) return currentPoints;

      const updatedPoints = currentPoints.slice(0, -1);
      setIsPolygonClosed(false);
      
      // Update map synchronously - no need for setTimeout
      updatePolygonOnMap(map, updatedPoints, false);
      updatePreviewLine(map, updatedPoints, null, false);
      
      return updatedPoints;
    });
  }, [isSetParking]);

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
            setIsPolygonClosed(true);
            updatePolygonOnMap(map, currentPoints, true);
            updatePreviewLine(map, currentPoints, null, true);
            return currentPoints;
          }
        }

        const updatedPoints = [...currentPoints, newPoint];
        updatePolygonOnMap(map, updatedPoints, false);
        
        return updatedPoints;
      });
    };

    const handleMouseMove = (e) => {
      if (isPolygonClosed) return;
      
      const mousePosition = [e.lngLat.lng, e.lngLat.lat];
      updatePreviewLine(map, polygonPoints, mousePosition, isPolygonClosed);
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
  }, [isSetParking, polygonPoints, isPolygonClosed]);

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
    handleBackToDrawing,
    isPolygonClosed,
    setIsPolygonClosed,
    polygonPoints,
    isLoading,
    showTimeSelection,
    setShowTimeSelection,
    pendingPolygon,
    fetchBuildings,
    hasParkingAnalysis,
  };
};

