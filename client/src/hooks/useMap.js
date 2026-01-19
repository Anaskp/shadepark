import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { getInitialCenter } from "../utils/geolocation";
import { createStyledMarker } from "../utils/mapMarker";

/**
 * Custom hook for initializing and managing the map instance
 * @param {Object} options - Map configuration options
 * @returns {Object} - { mapRef, markerRef, mapContainerRef }
 */
export const useMap = () => {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initializeMap = async () => {
      const center = await getInitialCenter([75.7842895286332, 11.249374725885966]);
      
      if (!mapContainerRef.current || mapRef.current) return;

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
        center: center,
        zoom: 18,
      });

      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      markerRef.current = new maplibregl.Marker({
        element: createStyledMarker(),
        anchor: "center",
      }).setLngLat(center)
        .addTo(map);
    };

    initializeMap();

    return () => {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return { mapRef, markerRef, mapContainerRef };
};

