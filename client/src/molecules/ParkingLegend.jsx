import React, { useState, useEffect, useRef } from "react";
import { Info } from "lucide-react";

/**
 * Legend for the parking sun/shade gradient. Shown when analysis is visible.
 * - Compact gradient strip + "More sun" / "More shade" (primary)
 * - (i) button opens short explanation (secondary)
 */
const ParkingLegend = ({ visible }) => {
  const [showInfo, setShowInfo] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!showInfo || !dialogRef.current) return;
    dialogRef.current.showModal();
    return () => {
      dialogRef.current?.close();
    };
  }, [showInfo]);

  if (!visible) return null;

  const gradientStyle = {
    background: "linear-gradient(to right, #EF4444 0%, #F97316 20%, #EAB308 40%, #A3E635 60%, #22C55E 80%, #16A34A 100%)",
  };

  const closeInfo = () => setShowInfo(false);

  return (
    <>
      <div
        className="absolute top-4 left-4 sm:top-auto sm:bottom-4 z-10"
        aria-label="Sun exposure legend: red is more sun, green is more shade"
      >
        <div className="relative bg-white/95 backdrop-blur-sm rounded-lg shadow-lg border border-gray-200 p-2.5 font-inter flex flex-col gap-1">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <p className="text-[10px] text-gray-500">Score: % time in shade</p>
              <button
                type="button"
                onClick={() => setShowInfo(true)}
                className="rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                title="What do the colors mean?"
                aria-label="What do the colors mean?"
              >
                <Info size={16} />
              </button>
            </div>
            <div
              className="w-full h-3 rounded-full border border-gray-200 shrink-0"
              style={gradientStyle}
            />
            <div className="flex justify-between text-[10px] text-gray-600">
              <span>More sun</span>
              <span>More shade</span>
            </div>
          </div>
        </div>
      </div>

      {/* Info modal */}
      <dialog
        ref={dialogRef}
        onCancel={closeInfo}
        className="fixed inset-0 w-full max-w-none h-full max-h-none m-0 p-0 bg-transparent open:flex open:items-center open:justify-center open:p-4 border-0"
        aria-labelledby="legend-info-title"
      >
        <button
          type="button"
          className="absolute inset-0 w-full h-full bg-black/50 cursor-default"
          onClick={closeInfo}
          aria-label="Close"
        />
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full mx-4 p-6 relative z-10 pointer-events-auto">
          <h2 id="legend-info-title" className="text-lg font-semibold text-gray-900 mb-2">
            What do the colors mean?
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed mb-4">
            Colors show how much of your selected time range each spot spends in shade.{" "}
            <strong className="text-gray-800">Red</strong> = more sun (less shade),{" "}
            <strong className="text-gray-800">green</strong> = more shade. The score is the
            fraction of time in shade (0–100%).
          </p>
            <div
              className="w-full h-3 rounded-full border border-gray-200 mb-2"
              style={gradientStyle}
            />
            <div className="flex justify-between text-[10px] text-gray-500 mb-4">
              <span>More sun</span>
              <span>More shade</span>
            </div>
            <button
              type="button"
              onClick={closeInfo}
              className="w-full bg-[#4F46E5] font-inter font-medium text-base px-7 py-3 rounded-xl text-white hover:bg-[#4338CA] transition-colors"
            >
              OK
            </button>
          </div>
        </dialog>
    </>
  );
};

export default ParkingLegend;
