'use client';

import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = "Delete",
  cancelText = "Cancel",
  onConfirm,
  onCancel
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[100] animate-in fade-in duration-200">
      <div className="bg-white/80 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden border border-white animate-in zoom-in-95 duration-200">
        
        <div className="p-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-inner">
              <AlertTriangle className="text-red-600" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-gray-800">{title}</h2>
            </div>
            <button 
              onClick={onCancel}
              className="ml-auto text-gray-400 hover:text-gray-600 p-2 rounded-full hover:bg-white/60 transition"
            >
              <X size={20} />
            </button>
          </div>
          
          <p className="text-gray-600 font-medium text-sm leading-relaxed">
            {message}
          </p>
        </div>

        <div className="p-4 border-t border-white/50 bg-white/40 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-5 py-2.5 bg-white/60 hover:bg-white text-gray-700 font-bold rounded-xl transition shadow-sm border border-white"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white font-bold rounded-xl transition shadow-lg shadow-red-500/30"
          >
            {confirmText}
          </button>
        </div>

      </div>
    </div>
  );
}