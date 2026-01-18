/**
 * Utility functions for creating map markers
 */

/**
 * Creates a styled marker element with pulse animation
 * @returns {HTMLElement} - The marker DOM element
 */
export const createStyledMarker = () => {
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

