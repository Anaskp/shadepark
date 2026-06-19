import { MapPin } from "lucide-react";

const SelectParkingAreaButton = ({ handleSetParking, compact = false }) => {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 shrink-0 rounded-full bg-[#4F46E5] text-white whitespace-nowrap font-inter font-medium ${
        compact ? "px-3 py-3 text-sm sm:gap-2 sm:px-5 sm:py-4 sm:text-base" : "gap-2 px-5 py-4 text-base"
      }`}
      onClick={handleSetParking}
    >
      <MapPin size={compact ? 18 : 20} className="shrink-0" strokeWidth={2} />
      Select Parking Area
    </button>
  );
};

export default SelectParkingAreaButton;
