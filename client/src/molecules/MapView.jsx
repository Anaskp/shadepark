import React, { useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { Loader2 } from "lucide-react";
import AlertModal from "./AlertModal";
import DrawingNavigationBar from "./DrawingNavigationBar";
import TimeSelectionSheet from "./TimeSelectionSheet";
import CurrentLocationButton from "../atoms/CurrentLocationButton";
import SelectParkingAreaButton from "../atoms/SelectParkingAreaButton";
import DrawingHintButton from "../atoms/DrawingHintButton";
import ParkingLegend from "./ParkingLegend";
import { useMap } from "../hooks/useMap";
import { useGeolocation } from "../hooks/useGeolocation";
import { useParkingSelection } from "../hooks/useParkingSelection";

const MapView = () => {
  const [modal, setModal] = useState({
    isOpen: false,
    title: "",
    message: "",
  });

  const { mapRef, markerRef, mapContainerRef } = useMap();
  const { isLocating, handleGetCurrentLocation } = useGeolocation(mapRef, markerRef);
  const { 
    isSetParking, 
    handleSetParking, 
    handleCancel, 
    handleDone, 
    handleRemoveLastPoint,
    handleBackToDrawing,
    isPolygonClosed, 
    polygonPoints, 
    isLoading,
    showTimeSelection,
    setShowTimeSelection,
    pendingPolygon,
    fetchBuildings,
    hasParkingAnalysis,
  } = useParkingSelection(mapRef);

  const handleTimeConfirm = ({ fromTime, toTime }) => {
    setShowTimeSelection(false);
    
    if (pendingPolygon) {
      fetchBuildings(pendingPolygon, { fromTime, toTime }, setModal);
    }
  };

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
      {(isSetParking || isLoading) && (
        <>
          <DrawingNavigationBar 
            onCancel={handleCancel} 
            onDone={() => handleDone(setModal)}
            onUndo={handleRemoveLastPoint}
            isPolygonClosed={isPolygonClosed}
            pointCount={polygonPoints.length}
            isLoading={isLoading}
          />
          {!isLoading && <DrawingHintButton />}
        </>
      )}
      {!isSetParking && (
        <>
          <CurrentLocationButton handleGetCurrentLocation={() =>  handleGetCurrentLocation(setModal) } isLocating={isLocating} />
          <SelectParkingAreaButton handleSetParking={() =>  handleSetParking(setModal) } />
        </>
      )}
      {/* Legend stays mounted so it always shows when analysis is visible */}
      <ParkingLegend visible={hasParkingAnalysis} />
      
      {/* Time Selection Sheet */}
      <TimeSelectionSheet
        isOpen={showTimeSelection}
        onConfirm={handleTimeConfirm}
        onCancel={handleBackToDrawing}
      />
      
      {/* Full-screen loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl p-8 flex flex-col items-center gap-4">
            <Loader2 size={48} className="animate-spin text-[#4F46E5]" />
            <p className="text-gray-700 font-inter font-medium text-lg">Loading buildings...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapView;