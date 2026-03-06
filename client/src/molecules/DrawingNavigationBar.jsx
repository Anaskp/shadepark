import { Undo2, Loader2 } from "lucide-react";

const DrawingNavigationBar = ({ onCancel, onDone, onUndo, isPolygonClosed, pointCount, isLoading = false }) => {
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
          disabled={!isPolygonClosed || isLoading}
          className={`font-inter font-medium text-base px-4 py-2 transition-colors flex items-center gap-2 ${
            isPolygonClosed && !isLoading
              ? "text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
              : "text-gray-400 cursor-not-allowed"
          }`}
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          {isLoading ? "Loading..." : "Done"}
        </button>
      </div>
    </div>
  );
};

export default DrawingNavigationBar;

