import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin } from 'lucide-react';
import CurrentLocationSpinner from "../atoms/CurrentLocationSpinner";
import AlertModal from "./AlertModal";

const getCurrentPosition = (options) => {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
};

export default function MapView({ children }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const [isLocating, setIsLocating] = useState(false);
  const [modal, setModal] = useState({
    isOpen: false,
    title: "",
    message: "",
  });

  const fallbackCenter = [75.828773, 11.255396]; // lng, lat

  const createStyledMarker = () => {
    const el = document.createElement("div");
    el.className = "relative w-10 h-10 flex items-center justify-center";
    
    const pulseRing = document.createElement("div");
    pulseRing.className = "absolute w-10 h-10 rounded-full bg-[#3B82F6]/40";
    pulseRing.style.animation = "pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite";
    
    const centerDot = document.createElement("div");
    centerDot.className = "relative w-4 h-4 rounded-full bg-[#3B82F6] shadow-lg z-10";
    
    el.appendChild(pulseRing);
    el.appendChild(centerDot);
    
    return el;
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const getInitialCenter = async () => {
      if (!navigator.geolocation) {
        return fallbackCenter;
      }

      try {
        if (navigator.permissions) {
          const permissionStatus = await navigator.permissions.query({
            name: "geolocation",
          });

          if (permissionStatus.state === "granted") {
            try {
              const position = await getCurrentPosition({
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0,
              });
              return [position.coords.longitude, position.coords.latitude];
            } catch {
              return fallbackCenter;
            }
          } else {
            return fallbackCenter;
          }
        } else {
          try {
            const position = await getCurrentPosition({
              enableHighAccuracy: true,
              timeout: 5000,
              maximumAge: 0,
            });
            return [position.coords.longitude, position.coords.latitude];
          } catch {
            return fallbackCenter;
          }
        }
      } catch {
        try {
          const position = await getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 0,
          });
          return [position.coords.longitude, position.coords.latitude];
        } catch {
          return fallbackCenter;
        }
      }
    };

    const initializeMap = async () => {
      const center = await getInitialCenter();
      
      if (!mapContainerRef.current || mapRef.current) return;

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
        center: center,
        zoom: 17,
      });

      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      new maplibregl.Marker({
        element: createStyledMarker(),
        anchor: "center",
      }).setLngLat(center)
        .addTo(map);
    };

    initializeMap();

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const handleGetCurrentLocation = () => {
    if (!mapRef.current) return;

    if (!navigator.geolocation) {
      setModal({
        isOpen: true,
        title: "Geolocation Not Supported",
        message: "Geolocation is not supported by your browser.",
      });
      return;
    }

    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { longitude, latitude } = position.coords;
        const map = mapRef.current;

        if (map) {
          map.flyTo({
            center: [longitude, latitude],
            zoom: 17,
            duration: 1500,
          });

        }

        new maplibregl.Marker({
          element: createStyledMarker(),
          anchor: "center",
        })
          .setLngLat([longitude, latitude])
          .addTo(map);

        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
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

        setModal({
          isOpen: true,
          title: errorTitle,
          message: errorMessage,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div className="relative">
      {/* Map container */}
      <div className="h-screen w-full rounded-[14px] overflow-hidden border border-gray-200">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>

      <button
        onClick={handleGetCurrentLocation}
        disabled={isLocating}
        className="absolute bottom-30 right-4 bg-white hover:bg-gray-50 disabled:bg-gray-100 text-gray-700 disabled:text-gray-400 rounded-full p-3 shadow-lg border border-gray-200 transition-all duration-200 hover:shadow-xl disabled:cursor-not-allowed z-10"
        title="Get current location"
        aria-label="Get current location"
      >
        {isLocating ? <CurrentLocationSpinner /> : <MapPin />}
      </button>

      {/* Alert Modal */}
      <AlertModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        title={modal.title}
        message={modal.message}
      />
      <div className="absolute left-0 top-0 w-full h-full pointer-events-none">
        {children}
      </div>
    </div>
  );
}