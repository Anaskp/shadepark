import React from "react";
import { Undo2 } from "lucide-react";

/**
 * Navigation bar component for polygon drawing mode
 * @param {Function} onCancel - Function to call when cancel is clicked
 * @param {Function} onDone - Function to call when done is clicked
 * @param {Function} onUndo - Function to call when undo is clicked
 * @param {boolean} isPolygonClosed - Whether the polygon is closed
 * @param {number} pointCount - Number of points in the polygon
 */
export default function DrawingNavigationBar({ onCancel, onDone, onUndo, isPolygonClosed, pointCount }) {
  return (
    <div className="absolute top-0 left-0 right-0 z-10 bg-gray-100/95 backdrop-blur-sm border-b border-gray-200">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="text-gray-700 font-inter font-medium text-base px-4 py-2 hover:text-gray-900 transition-colors"
          >
            Cancel
          </button>
          {pointCount > 0 && (
            <button
              onClick={onUndo}
              className="text-gray-700 hover:text-gray-900 transition-colors p-2"
              title="Remove last point"
            >
              <Undo2 size={20} />
            </button>
          )}
        </div>
        
        <h2 className="text-gray-700 font-inter font-medium text-base">
          Draw Parking Area
        </h2>
        
        <button
          onClick={onDone}
          disabled={!isPolygonClosed}
          className={`font-inter font-medium text-base px-4 py-2 transition-colors ${
            isPolygonClosed
              ? "text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
              : "text-gray-400 cursor-not-allowed"
          }`}
        >
          Done
        </button>
      </div>
    </div>
  );
}

