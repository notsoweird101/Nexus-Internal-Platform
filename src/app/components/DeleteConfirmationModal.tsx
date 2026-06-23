import React from "react";
import { IoClose } from "react-icons/io5";
import { HiOutlineExclamationTriangle } from "react-icons/hi2";

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = "Delete Comment",
  message = "Are you sure you want to delete this comment? This action cannot be undone.",
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div 
        className="bg-zinc-900 rounded-lg shadow-xl border border-zinc-700 max-w-md w-full animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-4 border-b border-zinc-700">
          <div className="flex items-center gap-2">
            <HiOutlineExclamationTriangle className="text-yellow-500 text-xl" />
            <h3 className="text-lg font-medium text-white">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <IoClose size={24} />
          </button>
        </div>
        
        <div className="p-6">
          <p className="text-zinc-300">{message}</p>
        </div>
        
        <div className="flex justify-end gap-3 p-4 pt-2 border-t border-zinc-700">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-md text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmationModal;
