import { Clock } from "lucide-react";

const ChangeTimeRangeButton = ({ onClick, compact = false }) => {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 shrink-0 rounded-full bg-white text-[#4F46E5] border-2 border-[#4F46E5] shadow-md hover:bg-indigo-50 transition-colors whitespace-nowrap font-inter font-medium ${
        compact ? "px-3 py-3 text-sm sm:gap-2 sm:px-5 sm:py-4 sm:text-base" : "gap-2 px-5 py-4 text-base"
      }`}
      onClick={onClick}
    >
      <Clock size={compact ? 18 : 20} className="shrink-0" strokeWidth={2} />
      Change Time
    </button>
  );
};

export default ChangeTimeRangeButton;
