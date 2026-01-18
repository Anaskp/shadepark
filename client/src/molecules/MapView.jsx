import React, { useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import AlertModal from "./AlertModal";
import DrawingNavigationBar from "./DrawingNavigationBar";
import CurrentLocationButton from "../atoms/CurrentLocationButton";
import SelectParkingAreaButton from "../atoms/SelectParkingAreaButton";
import DrawingHintButton from "../atoms/DrawingHintButton";
import { useMap } from "../hooks/useMap";
import { useGeolocation } from "../hooks/useGeolocation";
import { useParkingSelection } from "../hooks/useParkingSelection";

export default function MapView() {
  const [modal, setModal] = useState({
    isOpen: false,
    title: "",
    message: "",
  });

  const { mapRef, markerRef, mapContainerRef } = useMap();
  const { isLocating, handleGetCurrentLocation } = useGeolocation(mapRef, markerRef);
  const { isSetParking, handleSetParking, handleCancel, handleDone, handleRemoveLastPoint, isPolygonClosed, polygonPoints } = useParkingSelection(mapRef);

  return (
    <div className="relative">
      {/* Map container */}
      <div className="h-screen w-full rounded-[14px] overflow-hidden border border-gray-200">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>

      {/* Alert Modal */}
      <AlertModal
        isOpen={modal.isOpen}
        onClose={() => setModal({ ...modal, isOpen: false })}
        title={modal.title}
        message={modal.message}
      />
      {isSetParking && (
        <>
          <DrawingNavigationBar 
            onCancel={handleCancel} 
            onDone={handleDone}
            onUndo={handleRemoveLastPoint}
            isPolygonClosed={isPolygonClosed}
            pointCount={polygonPoints.length}
          />
          <DrawingHintButton />
        </>
      )}
      {!isSetParking && (
        <>
          <CurrentLocationButton handleGetCurrentLocation={() =>  handleGetCurrentLocation(setModal) } isLocating={isLocating} />
          <SelectParkingAreaButton handleSetParking={() =>  handleSetParking(setModal) } />
        </>
      )}
    </div>
  );
}