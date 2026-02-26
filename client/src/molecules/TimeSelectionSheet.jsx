import React, { useState, useEffect, useRef } from "react";
import { useMobile } from "../hooks/useMobile";
import { getDefaultTimeRange } from "../utils/timeUtils";

/**
 * Time selection component - shows modal on desktop, bottom sheet on mobile
 * @param {boolean} isOpen - Whether the sheet is open
 * @param {Function} onConfirm - Function to call when confirmed, receives { fromTime, toTime }
 * @param {Function} onCancel - Function to call when cancelled
 */
const TimeSelectionSheet = ({ isOpen, onConfirm, onCancel }) => {
  const isMobile = useMobile();
  const [fromTime, setFromTime] = useState("");
  const [toTime, setToTime] = useState("");
  const [focusedInput, setFocusedInput] = useState(null);
  const hasInitialized = useRef(false);
  const fromInputRef = useRef(null);
  const toInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && !hasInitialized.current) {
      const { fromTime: defaultFromTime, toTime: defaultToTime } = getDefaultTimeRange();
      setFromTime(defaultFromTime);
      setToTime(defaultToTime);
      hasInitialized.current = true;
    }
    if (!isOpen) {
      hasInitialized.current = false;
    }
  }, [isOpen]);

  const handleSubmit = () => {
    onConfirm({ fromTime, toTime });
  };

  const handleBackdropClick = () => {
    const activeInput = focusedInput === "from" ? fromInputRef.current : toInputRef.current;
    if (activeInput) {
      activeInput.blur();
      setFocusedInput(null);
      return;
    }

    if (!isMobile) {
      onCancel();
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className={isMobile ? "px-6 pb-8" : "px-8 py-6"}>
      <h2 className="text-xl font-inter font-bold text-gray-900 mb-6">
        Select Time Range
      </h2>

      {/* Time selection content */}
      <div className="mb-6 space-y-4">
        {/* From Time Input */}
        <div>
          <label 
            htmlFor="from-time" 
            className="block text-sm font-inter font-medium text-gray-700 mb-2"
          >
            From
          </label>
          <input
            ref={fromInputRef}
            id="from-time"
            type="time"
            value={fromTime}
            onChange={(e) => setFromTime(e.target.value)}
            onFocus={() => setFocusedInput("from")}
            onBlur={() => setFocusedInput(null)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 font-inter focus:outline-none focus:ring-2 focus:ring-[#4F46E5] focus:border-transparent transition-all"
          />
        </div>

        {/* To Time Input */}
        <div>
          <label 
            htmlFor="to-time" 
            className="block text-sm font-inter font-medium text-gray-700 mb-2"
          >
            To
          </label>
          <input
            ref={toInputRef}
            id="to-time"
            type="time"
            value={toTime}
            onChange={(e) => setToTime(e.target.value)}
            onFocus={() => setFocusedInput("to")}
            onBlur={() => setFocusedInput(null)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 font-inter focus:outline-none focus:ring-2 focus:ring-[#4F46E5] focus:border-transparent transition-all"
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-inter font-medium hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 px-4 py-3 bg-[#4F46E5] text-white rounded-lg font-inter font-medium hover:bg-[#4338CA] transition-colors"
        >
          Submit
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 z-40"
        onClick={handleBackdropClick}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !isMobile) {
            onCancel();
          }
        }}
        role="button"
        tabIndex={-1}
        aria-label="Close time selection"
      />
      
      {isMobile ? (
        /* Bottom Sheet for Mobile */
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
          {/* Drag Handle */}
          <div className="flex justify-center pt-3 pb-2">
            <div className="w-12 h-1 bg-gray-300 rounded-full" />
          </div>
          {content}
        </div>
      ) : (
        /* Modal for Desktop */
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 transform transition-all"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
};

export default TimeSelectionSheet;
