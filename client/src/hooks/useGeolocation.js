import { useState } from "react";
import { getCurrentPosition, getGeolocationError } from "../utils/geolocation";
import { createStyledMarker } from "../utils/mapMarker";
import maplibregl from "maplibre-gl";

/**
 * Custom hook for handling geolocation operations
 * @param {Object} mapRef - Reference to the map instance
 * @param {Object} markerRef - Reference to the marker instance
 * @returns {Object} - { isLocating, handleGetCurrentLocation }
 */
export const useGeolocation = (mapRef, markerRef) => {
  const [isLocating, setIsLocating] = useState(false);

  const handleGetCurrentLocation = async (setModal) => {
    if (!mapRef.current) return;

    if (!navigator.geolocation) {
      setModal({
        isOpen : true,
        title  : "Geolocation Not Supported",
        message: "Geolocation is not supported by your browser.",
      });
      return;
    }

    setIsLocating(true);

    try {
      const position = await getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      });

      const { longitude, latitude } = position.coords;
      const map = mapRef.current;

      if (map) {
        map.flyTo({
          center: [longitude, latitude],
          zoom: 18,
          duration: 1500,
        });

        if (markerRef.current) {
          markerRef.current.remove();
        }

        markerRef.current = new maplibregl.Marker({
          element: createStyledMarker(),
          anchor: "center",
        })
          .setLngLat([longitude, latitude])
          .addTo(map);
      }

      setIsLocating(false);
    } catch (error) {
      setIsLocating(false);
      const { errorTitle, errorMessage } = getGeolocationError(error);
      if (setModal) {
        setModal({
          isOpen: true,
          title: errorTitle,
          message: errorMessage,
        });
      }
    }
  };

  return { isLocating, handleGetCurrentLocation };
};

