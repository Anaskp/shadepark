import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { getInitialCenter } from "../utils/geolocation";
import { createStyledMarker } from "../utils/mapMarker";

/** ESRI World Imagery: satellite/aerial basemap. */
const MAP_STYLE = {
  version: 8,
  sources: {
    "esri-world-imagery": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution:
        "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    },
  },
  layers: [
    {
      id: "esri-satellite-layer",
      type: "raster",
      source: "esri-world-imagery",
      minzoom: 0,
      maxzoom: 22,
    },
  ],
};

/**
 * Custom hook for initializing and managing the map instance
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
        style: MAP_STYLE,
        center: center,
        zoom: 18,
        pitch: 0,
        bearing: 0,
        maxPitch: 0,
        dragRotate: false,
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

