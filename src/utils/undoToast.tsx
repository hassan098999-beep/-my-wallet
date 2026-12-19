import React from 'react';
import toast from 'react-hot-toast';
import { RotateCcw } from 'lucide-react';
import { hapticFeedback } from '../utils';

/**
 * Displays a 5-second toast with a clickable "تراجع" (Undo) button.
 * Overrides the global toast pointer-events: none style so the action button works reliably.
 */
export function showUndoToast(
  message: string,
  onUndo: () => void | Promise<void>,
  options?: { undoLabel?: string; duration?: number }
) {
  const duration = options?.duration ?? 5000;
  const undoLabel = options?.undoLabel ?? 'تراجع';

  toast(
    (t) => (
      <div
        dir="rtl"
        className="flex items-center justify-between gap-3 w-full text-right font-tajawal"
        style={{ pointerEvents: 'auto' }}
      >
        <span className="text-xs font-bold leading-snug text-white flex-1">
          {message}
        </span>
        <button
          type="button"
          onClick={async () => {
            hapticFeedback('medium');
            toast.dismiss(t.id);
            await onUndo();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-[11px] font-black transition-all shrink-0 cursor-pointer"
        >
          <RotateCcw size={12} strokeWidth={2.5} />
          <span>{undoLabel}</span>
        </button>
      </div>
    ),
    {
      duration,
      style: {
        background: '#0f172a',
        color: '#fff',
        borderRadius: '1rem',
        padding: '10px 12px',
        pointerEvents: 'auto',
        border: '1px solid rgba(148, 163, 184, 0.25)',
        boxShadow: '0 10px 30px -10px rgba(0,0,0,0.45)',
        maxWidth: '380px',
        width: '100%',
      },
    }
  );
}
