import { useState, useEffect } from "react";

/**
 * Custom hook for detecting mobile viewport
 * @param {number} breakpoint - Breakpoint width in pixels (default: 768)
 * @returns {boolean} - True if viewport is mobile
 */
export const useMobile = (breakpoint = 768) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < breakpoint);
    };

    checkMobile();

    window.addEventListener("resize", checkMobile);

    return () => {
      window.removeEventListener("resize", checkMobile);
    };
  }, [breakpoint]);

  return isMobile;
};

