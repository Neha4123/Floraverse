import { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-[#faf8f4] dark:bg-[#141a17] border border-[#e4dfd6] dark:border-[#28302b] p-6 space-y-5 relative">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close confirmation dialog"
          className="absolute top-4 right-4 text-[#68706b] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-2 pr-6">
          <h3
            id="confirm-dialog-title"
            className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]"
          >
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[#4c534f] dark:text-[#c2c8c3]">
            {description}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-9 px-4 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-9 px-4 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer ${
              destructive
                ? 'bg-[#8c2b24] text-white hover:bg-[#70221c]'
                : 'bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311]'
            }`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
