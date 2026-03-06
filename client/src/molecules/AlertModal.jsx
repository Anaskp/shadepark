import { useEffect, useRef } from "react";

const AlertModal = ({ isOpen, onClose, title, message }) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 z-50 m-0 w-full max-w-none h-full max-h-none p-4 border-0 bg-transparent flex items-center justify-center backdrop:bg-black/50"
      aria-labelledby="modal-title"
      aria-describedby="modal-message"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full mx-4 transform transition-all">
        <div className="px-6 pt-6 pb-4">
          <h3 id="modal-title" className="text-lg font-semibold text-gray-900">
            {title}
          </h3>
        </div>

        <div className="px-6 pb-6">
          <p id="modal-message" className="text-sm text-gray-600 leading-relaxed mb-4">
            {message}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full bg-[#4F46E5] font-inter font-medium text-base px-7 py-4 rounded-xl text-white hover:bg-[#4338CA] transition-colors"
          >
            OK
          </button>
        </div>
      </div>
    </dialog>
  );
};

export default AlertModal;

