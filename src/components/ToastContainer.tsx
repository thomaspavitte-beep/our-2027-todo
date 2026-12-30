import { CheckCircle2, Sparkles, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 md:bottom-6 md:left-auto md:right-6 md:translate-x-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-fade-up flex items-center gap-3 rounded-2xl border border-[#E5DDD1] bg-[#1E1C1A] px-4 py-3 text-[#FAF8F4] shadow-lg dark:border-[#3A352F] dark:bg-[#2A2723]"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7BC08C]" />
          ) : toast.tone === 'accent' ? (
            <Sparkles className="h-4 w-4 shrink-0 text-[#E58B65]" />
          ) : (
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#C8643B]" />
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{toast.title}</p>
            {toast.subtitle && (
              <p className="truncate text-xs text-[#C7C0B6]">{toast.subtitle}</p>
            )}
          </div>

          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                onDismiss(toast.id);
              }}
              className="shrink-0 rounded-lg bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#FAF8F4] transition hover:bg-white/20"
            >
              {toast.actionLabel}
            </button>
          )}

          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-lg p-1 text-[#A7A096] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
