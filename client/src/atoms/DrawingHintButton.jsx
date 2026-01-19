import React from "react";

/**
 * Hint shown during polygon drawing
 * Displays "Tap to add points" instruction
 */
const DrawingHintButton = () => {
  return (
    <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-10 bg-[#4F46E5] text-white font-inter font-medium text-base px-5 py-2 rounded-full">
      Tap to add points
    </div>
  );
};

export default DrawingHintButton;

