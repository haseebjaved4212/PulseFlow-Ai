import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'error';
}

export default function Toast({
  toast,
  onDismiss
}: {
  toast: ToastState | null;
  onDismiss: () => void;
}) {
  if (!toast?.message) return null;

  const icon =
    toast.tone === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
    ) : toast.tone === 'error' ? (
      <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
    ) : (
      <Info className="w-4 h-4 text-indigo-400 shrink-0" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-md rounded-md border border-slate-200 dark:border-[#2A303E] bg-white dark:bg-[#151821] text-slate-900 dark:text-[#F4F4F6] px-4 py-3 flex items-center gap-3 shadow-lg"
    >
      {icon}
      <span className="text-sm leading-snug flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
